import { capabilities, setComponentManager } from '@ember/component';
import { assert, warn } from '@ember/debug';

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

function isMissing(value) {
  return value === null || value === undefined;
}

function isSimpleClick(event) {
  const modifier =
    event.shiftKey || event.metaKey || event.altKey || event.ctrlKey;

  return !modifier && event.button === 0;
}

function classFor(className, defaultClass) {
  return className === true || isMissing(className) ? defaultClass : className;
}

/**
  Links to one of the engine's external routes. It takes the arguments that
  `<LinkTo>` takes, and works the same way:

  ```handlebars
  <LinkToExternal @route="home">Go home</LinkToExternal>
  ```

  It follows Ember's own `<LinkTo>`, which can't be reused because it always adds
  the engine's mount point to the route name.
*/
export default class LinkToExternal {
  constructor(owner, args) {
    assert(
      'You must provide at least one of the `@route`, `@model`, `@models` or `@query` arguments to `<LinkToExternal>`.',
      'route' in args || 'model' in args || 'models' in args || 'query' in args,
    );
    assert(
      'You cannot provide both the `@model` and `@models` arguments to `<LinkToExternal>`.',
      !('model' in args && 'models' in args),
    );

    for (const name of Object.keys(args)) {
      assert(
        `\`<LinkToExternal>\` does not support the \`@${name}\` argument. HTML attributes go on it without the \`@\`.`,
        SUPPORTED_ARGUMENTS.includes(name),
      );
    }

    this.owner = owner;
    this.args = args;
    this.routing = owner.lookup('service:-routing');
  }

  // `currentRouteName` also changes for loading and error substates, which can't
  // be linked to. `currentState` only changes once a transition has finished.
  get currentRoute() {
    const { currentState, currentRouteName } = this.routing;

    if (!this.lastRoute || this.lastRoute.state !== currentState) {
      this.lastRoute = { state: currentState, name: currentRouteName };
    }

    return this.lastRoute.name;
  }

  get route() {
    if (!('route' in this.args)) {
      return this.currentRoute;
    }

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

  get query() {
    return { ...this.args.query };
  }

  get isLoading() {
    return isMissing(this.route) || this.models.some(isMissing);
  }

  get href() {
    if (this.isLoading) {
      return '#';
    }

    const { routing, route, models, query } = this;

    // The URL can use the current params, so it has to follow every transition.
    routing.currentState;

    try {
      return routing.generateURL(route, models, query);
    } catch (error) {
      error.message = `While generating link to external route "${route}": ${error.message}`;
      throw error;
    }
  }

  get class() {
    const { args, routing } = this;
    const { currentState, targetState } = routing;
    const isActive = this.isActiveIn(currentState);
    const willBeActive =
      currentState === targetState ? isActive : this.isActiveIn(targetState);

    return [
      isActive && classFor(args.activeClass, 'active'),
      this.isLoading && classFor(args.loadingClass, 'loading'),
      args.disabled && classFor(args.disabledClass, 'disabled'),
      isActive && !willBeActive && 'ember-transitioning-out',
      !isActive && willBeActive && 'ember-transitioning-in',
    ]
      .filter(Boolean)
      .join(' ');
  }

  // Without a mount point, the name is already one of the app's routes. That's
  // the case in the app itself, and in an engine rendered with `{{mount}}`.
  externalRoute(name) {
    return this.owner.mountPoint ? this.owner._getExternalRoute(name) : name;
  }

  isActiveIn(routerState) {
    if (!routerState || this.isLoading) {
      return false;
    }

    const { routing } = this;
    const currentWhen = this.args['current-when'];

    if (typeof currentWhen === 'boolean') {
      return currentWhen;
    }

    if (typeof currentWhen === 'string') {
      return currentWhen
        .split(' ')
        .some((name) =>
          routing.isActiveForRoute(
            [],
            undefined,
            this.externalRoute(name),
            routerState,
          ),
        );
    }

    return routing.isActiveForRoute(
      this.models,
      this.query,
      this.route,
      routerState,
    );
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

    this.routing.transitionTo(
      this.route,
      this.models,
      this.query,
      this.args.replace === true,
    );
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
