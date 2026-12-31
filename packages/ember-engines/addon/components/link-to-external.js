import { capabilities, setComponentManager } from '@ember/component';
import { assert, warn } from '@ember/debug';
import { getEngineParent } from '@ember/engine';
import { tracked } from '@glimmer/tracking';

const SUPPORTED_ARGUMENTS = [
  'route',
  'model',
  'models',
  'query',
  'replace',
  'disabled',
  'current-when',
  'activeClass',
  'loadingClass',
  'disabledClass',
];

// What to do instead of arguments that only the classic component took.
const REPLACEMENTS = {
  bubbles: 'Stop the event in your own `{{on "click"}}` handler.',
  disabledWhen: 'Use `@disabled`.',
  eventName: 'Navigate with the router service in your own `{{on}}` handler.',
  loadingHref: 'The `href` is always `#` while the link is loading.',
  preventDefault: 'Leave it out, or use an `<a>` to load the whole page.',
  tagName: 'It is always an `<a>`.',
};

function isMissing(value) {
  return value === null || value === undefined;
}

function isSimpleClick(event) {
  const modifier =
    event.shiftKey || event.metaKey || event.altKey || event.ctrlKey;

  return !modifier && event.button === 0;
}

function getHost(owner) {
  const parent = getEngineParent(owner);

  return parent ? getHost(parent) : owner;
}

// `urlFor` writes arrays in a format that routes can't read back.
function serializeQuery(query) {
  return Object.fromEntries(
    Object.entries(query).map(([key, value]) => [
      key,
      Array.isArray(value) ? JSON.stringify(value) : value,
    ]),
  );
}

function classFor(className, defaultClass) {
  return className === true || isMissing(className) ? defaultClass : className;
}

// Counts the transitions that have finished. `currentURL` and `currentRoute`
// also change for loading and error substates, which don't have the params of the
// route they replace.
class FinishedTransitions {
  @tracked count = 0;

  constructor(router) {
    // Tests often replace the router service with a stub that has no events.
    router.on?.('routeDidChange', ({ to }) => {
      // This event also comes after an error substate, with the failed route.
      if (to.name === router.currentRouteName) {
        this.count++;
      }
    });
  }
}

const finishedTransitions = new WeakMap();

function getFinishedTransitions(router) {
  if (!finishedTransitions.has(router)) {
    finishedTransitions.set(router, new FinishedTransitions(router));
  }

  return finishedTransitions.get(router);
}

/**
  Links to one of the engine's external routes. It takes the arguments that
  `<LinkTo>` takes, and `@route` is required:

  ```handlebars
  <LinkToExternal @route="home">Go home</LinkToExternal>
  ```

  Ember's own `<LinkTo>` can't be used for this, because it always adds the
  engine's mount point to the route name. This one uses the app's router service
  instead, so its URLs are the ones that `router.urlFor` returns.
*/
export default class LinkToExternal {
  constructor(owner, args) {
    assert(
      'You must provide the `@route` argument to `<LinkToExternal>`.',
      'route' in args,
    );
    assert(
      'You cannot provide both the `@model` and `@models` arguments to `<LinkToExternal>`.',
      !('model' in args && 'models' in args),
    );

    for (const name of Object.keys(args)) {
      assert(
        `\`<LinkToExternal>\` does not support the \`@${name}\` argument. ${
          REPLACEMENTS[name] ??
          "If it's an HTML attribute, write it without the `@`."
        }`,
        SUPPORTED_ARGUMENTS.includes(name),
      );
    }

    this.owner = owner;
    this.args = args;
    this.router = getHost(owner).lookup('service:router');
    this.finishedTransitions = getFinishedTransitions(this.router);
  }

  get route() {
    const { route } = this.args;

    return isMissing(route) ? route : this.externalRoute(route);
  }

  get models() {
    if ('models' in this.args) {
      const { models } = this.args;

      assert(
        'The `@models` argument to `<LinkToExternal>` must be an array.',
        Array.isArray(models),
      );

      return models;
    }

    return 'model' in this.args ? [this.args.model] : [];
  }

  get routeArgs() {
    return this.routeArgsWith({ ...this.args.query });
  }

  get isLoading() {
    return isMissing(this.route) || this.models.some(isMissing);
  }

  get href() {
    if (this.isLoading) {
      return '#';
    }

    const { router, route } = this;
    const query = serializeQuery({ ...this.args.query });

    // The URL can use the current params, which `urlFor` doesn't track.
    this.finishedTransitions.count;

    try {
      return router.urlFor(...this.routeArgsWith(query));
    } catch (error) {
      // Before the first transition, as in a rendering test, there are no params.
      if (isMissing(router.currentURL)) {
        return undefined;
      }

      error.message = `While generating link to external route "${route}": ${error.message}`;
      throw error;
    }
  }

  get class() {
    const { args, isActive, isLoading } = this;

    return [
      isActive && classFor(args.activeClass, 'active'),
      isLoading && classFor(args.loadingClass, 'loading'),
      args.disabled && classFor(args.disabledClass, 'disabled'),
    ]
      .filter(Boolean)
      .join(' ');
  }

  // Outside an engine, the name is already one of the app's routes.
  externalRoute(name) {
    return getEngineParent(this.owner)
      ? this.owner._getExternalRoute(name)
      : name;
  }

  routeArgsWith(queryParams) {
    return [this.route, ...this.models, { queryParams }];
  }

  get isActive() {
    const { router } = this;

    // Unlike `urlFor`, `isActive` tracks the URL, so this doesn't need `count`.
    // When the app starts in a loading substate, the URL doesn't change once the
    // route has loaded, but `currentRoute` does.
    if (!router.currentRoute || this.isLoading) {
      return false;
    }

    const currentWhen = this.args['current-when'];

    if (typeof currentWhen === 'boolean') {
      return currentWhen;
    }

    if (typeof currentWhen === 'string') {
      return currentWhen
        .split(' ')
        .some((name) => router.isActive(this.externalRoute(name)));
    }

    try {
      return router.isActive(...this.routeArgs);
    } catch {
      // `isActive` passes strings from the URL to the route's own
      // `serializeQueryParam`, which can throw if it expects something else.
      // emberjs/ember.js#21988 fixes that.
      return false;
    }
  }

  navigate = (event) => {
    const { target } = event.currentTarget;

    if (!isSimpleClick(event) || (target && target !== '_self')) {
      return;
    }

    event.preventDefault();

    if (this.args.disabled) {
      return;
    }

    if (this.isLoading) {
      warn(
        'This link is in an inactive loading state because at least one of its models ' +
          'currently has a null/undefined value, or the provided route name is invalid.',
        false,
        { id: 'ember-glimmer.link-to.inactive-loading-state' },
      );
      return;
    }

    if (this.args.replace) {
      this.router.replaceWith(...this.routeArgs);
    } else {
      this.router.transitionTo(...this.routeArgs);
    }
  };
}

// The smallest component manager that works, so that ember-engines doesn't have
// to depend on a version of `@glimmer/component`.
class LinkToExternalManager {
  capabilities = capabilities('3.13');

  constructor(owner) {
    this.owner = owner;
  }

  createComponent(Component, { named, positional }) {
    assert(
      'LinkToExternal does not take positional arguments. Use `<LinkToExternal @route="...">` instead.',
      positional.length === 0,
    );

    return new Component(this.owner, named);
  }

  getContext(component) {
    return component;
  }
}

setComponentManager(
  (owner) => new LinkToExternalManager(owner),
  LinkToExternal,
);
