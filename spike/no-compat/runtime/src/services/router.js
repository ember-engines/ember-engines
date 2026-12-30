import Service from '@ember/service';
import { getOwner } from '@ember/owner';
import { dependentKeyCompat } from '@ember/object/compat';
import { assert } from '@ember/debug';
import { isDestroying, registerDestructor } from '@ember/destroyable';
import { rootOwner } from '../-private/root-owner.js';

// As with Ember's RouterService, an empty string or one starting with `/` is a
// URL, not a route name.
function isURL(name) {
  return name === '' || name[0] === '/';
}

// Evented's `(name, method)` and `(name, target, method)`, where a method can
// be a function or the name of one on the target.
function listener(target, method) {
  return method === undefined ? { target: null, method: target } : { target, method };
}

// An engine's `service:router`: the host's router service, with route names
// inside the engine and `*External` methods for its `externalRoutes`. The
// engine base class registers it on each instance, so nothing is reopened.
//
// Route events are the host's. The engine's listeners live on this service and
// it passes the host's events on, so they go when the engine is destroyed,
// while the host's router lives on. It keeps them itself: Evented and
// `@ember/object/events` are deprecated (RFC 1111), and RouterService builds
// its event methods on Ember internals.
export default class EngineRouterService extends Service {
  #engine = getOwner(this);
  #host = rootOwner(this.#engine).lookup('service:router');
  #listeners = new Map();
  #routeWillChange = (transition) => this.#send('routeWillChange', transition);
  #routeDidChange = (transition) => this.#send('routeDidChange', transition);

  constructor(owner) {
    super(owner);
    this.#host.on('routeWillChange', this.#routeWillChange);
    this.#host.on('routeDidChange', this.#routeDidChange);
    // A destructor, not willDestroy: plain services built without Ember's
    // classic features never call willDestroy.
    registerDestructor(this, () => {
      // An event the host is already dispatching can still reach #send.
      this.#listeners.clear();
      // When the whole app is torn down, the host's router goes too.
      if (!isDestroying(this.#host)) {
        this.#host.off('routeWillChange', this.#routeWillChange);
        this.#host.off('routeDidChange', this.#routeDidChange);
      }
    });
  }

  #routeName(name) {
    let { mountPoint } = this.#engine;
    assert(
      `A routeless engine has no routes of its own, so "${name}" can't be named. Use the *External methods for the host's routes.`,
      mountPoint,
    );
    return name === 'application' ? mountPoint : `${mountPoint}.${name}`;
  }

  #externalRouteName(name) {
    return this.#engine._getExternalRoute(name);
  }

  // A leading string names a route; models or query params on their own apply
  // to the current route, as with Ember's RouterService.
  #transitionArgs(args) {
    let [name, ...rest] = args;
    if (typeof name !== 'string') return args;
    if (isURL(name)) return [name];
    return [this.#routeName(name), ...rest];
  }

  // The host's router service, as ember-engines-router-service exposed it.
  get externalRouter() {
    return this.#host;
  }

  @dependentKeyCompat
  get rootURL() {
    return this.#host.rootURL;
  }

  @dependentKeyCompat
  get currentURL() {
    return this.#host.currentURL;
  }

  @dependentKeyCompat
  get currentRouteName() {
    let name = this.#host.currentRouteName;
    let { mountPoint } = this.#engine;

    // Null when none of the engine's routes is current: before the first
    // transition (as in a rendering test), on a route outside the engine, or
    // in a routeless instance, which has no mount point.
    if (!name || !mountPoint) return null;
    if (name === mountPoint) return 'application';
    if (!name.startsWith(`${mountPoint}.`)) return null;
    return name.slice(mountPoint.length + 1);
  }

  transitionTo(...args) {
    return this.#host.transitionTo(...this.#transitionArgs(args));
  }

  replaceWith(...args) {
    return this.#host.replaceWith(...this.#transitionArgs(args));
  }

  urlFor(name, ...args) {
    return this.#host.urlFor(this.#routeName(name), ...args);
  }

  isActive(name, ...args) {
    return this.#host.isActive(this.#routeName(name), ...args);
  }

  // Without a name, every active route of the engine, as RouterService#refresh
  // does for the app. The host's router looks its pivot route up on the host,
  // which can't see engine routes, so the engine's route refreshes itself.
  refresh(name) {
    let pivot = name || 'application';
    if (isURL(pivot)) return this.#host.refresh(pivot);

    let route = this.#engine.lookup(`route:${pivot}`);
    assert(`The route "${pivot}" was not found`, route);
    assert(`The route "${pivot}" is currently not active`, this.isActive(pivot));
    return route.refresh();
  }

  transitionToExternal(name, ...args) {
    return this.#host.transitionTo(this.#externalRouteName(name), ...args);
  }

  replaceWithExternal(name, ...args) {
    return this.#host.replaceWith(this.#externalRouteName(name), ...args);
  }

  urlForExternal(name, ...args) {
    return this.#host.urlFor(this.#externalRouteName(name), ...args);
  }

  isActiveExternal(name, ...args) {
    return this.#host.isActive(this.#externalRouteName(name), ...args);
  }

  refreshExternal(name, ...args) {
    return this.#host.refresh(this.#externalRouteName(name), ...args);
  }

  on(name, target, method) {
    this.#add(name, listener(target, method), false);
    return this;
  }

  one(name, target, method) {
    this.#add(name, listener(target, method), true);
    return this;
  }

  off(name, target, method) {
    this.#remove(name, listener(target, method));
    return this;
  }

  has(name) {
    return (this.#listeners.get(name)?.length ?? 0) > 0;
  }

  // As in Ember, adding a listener again replaces it.
  #add(name, { target, method }, once) {
    assert(
      `A listener for '${name}' needs a function or a method name.`,
      typeof method === 'function' || typeof method === 'string',
    );
    this.#remove(name, { target, method });
    this.#listeners.get(name).push({ target, method, once });
  }

  #remove(name, { target, method }) {
    let remaining = (this.#listeners.get(name) ?? []).filter(
      (l) => l.target !== target || l.method !== method,
    );
    this.#listeners.set(name, remaining);
  }

  // The callback's `this` is its target, or this service, which is also where
  // a method name without a target is looked up.
  #send(name, ...args) {
    for (let l of this.#listeners.get(name) ?? []) {
      if (l.once) this.#remove(name, l);
      let target = l.target ?? this;
      let fn = typeof l.method === 'string' ? target[l.method] : l.method;
      fn.apply(target, args);
    }
  }
}
