import Engine, { getEngineParent } from '@ember/engine';
import EngineInstance from '@ember/engine/instance';
import EngineRouterService from './services/router.js';

// The engine side of the host/engine contract, without patching Ember.
//
// Engines extend this instead of `@ember/engine`. Ember builds every engine
// instance through the public `Engine#buildInstance`, so the contract lives in
// an `EngineInstance` subclass. It wires the host's services, external routes
// and the engine's own `service:router` in the public `boot()`, after Ember
// has set the engine's parent and before anything in the engine is looked up.
//
// The host side is unchanged from ember-engines: the parent's `engines` map,
// keyed by engine name, lists `dependencies: { services, externalRoutes }`.
// A service entry can rename: `{ localName: 'hostName' }`. An engine that
// needs nothing leaves out `dependencies`, and its parent needs no entry.
//
// `buildInstance` calls `ensureInitializers()` first, as the stock one does,
// so an engine's initializers still run. It goes away with initializers.

function serviceMap(entries = []) {
  let map = Object.create(null);
  for (let entry of entries) {
    if (typeof entry === 'string') {
      map[entry] = entry;
    } else {
      for (let [local, host] of Object.entries(entry)) map[local] = host;
    }
  }
  return map;
}

// The contract's checks throw rather than assert: production builds strip
// asserts, and an engine missing a dependency would then fail later, far from
// the cause.
class ContractEngineInstance extends EngineInstance {
  _externalRoutes = Object.create(null);
  #wired = false;
  #failure;

  boot(options) {
    // A failed boot is final, as Ember's own boot promise is.
    if (this.#failure) throw this.#failure;
    if (!this.#wired) {
      try {
        this.#wire();
      } catch (error) {
        this.#failure = error;
        throw error;
      }
      this.#wired = true;
    }
    return super.boot(options);
  }

  // Checks everything before registering anything, so a failed boot leaves
  // nothing half-wired.
  #wire() {
    let name = this.base.engineName;
    if (!name) {
      throw new Error('An engine that extends ember-engines-runtime/engine must set `engineName`.');
    }

    let parent = getEngineParent(this);
    let provided = parent.base.engines?.[name]?.dependencies ?? {};
    let required = this.base.dependencies ?? {};
    let hostNames = serviceMap(provided.services);
    let services = [];

    for (let local of required.services ?? []) {
      let host = hostNames[local];
      if (!host) {
        throw new Error(`Engine '${name}' requires service '${local}', but its parent's \`engines.${name}.dependencies.services\` doesn't provide it.`);
      }
      let service = parent.lookup(`service:${host}`);
      if (!service) {
        throw new Error(`Engine '${name}': the parent has no service '${host}'.`);
      }
      services.push([local, service]);
    }

    // A list of names; a map's keys are accepted too.
    let requiredRoutes = Array.isArray(required.externalRoutes)
      ? required.externalRoutes
      : Object.keys(required.externalRoutes ?? {});
    let routes = [];

    for (let local of requiredRoutes) {
      let route = provided.externalRoutes?.[local];
      if (!route) {
        throw new Error(`Engine '${name}' requires external route '${local}', but its parent's \`engines.${name}.dependencies.externalRoutes\` doesn't map it.`);
      }
      routes.push([local, route]);
    }

    for (let [local, service] of services) {
      this.register(`service:${local}`, service, { instantiate: false });
    }
    for (let [local, route] of routes) {
      this._externalRoutes[local] = route;
    }

    // Unless the engine ships its own router service or takes the host's
    // through `dependencies.services`.
    if (!this.hasRegistration('service:router')) {
      this.register('service:router', EngineRouterService);
    }
  }

  // The name ember-engines uses, which v1 code may call.
  _getExternalRoute(local) {
    let route = this._externalRoutes[local];
    if (!route) {
      throw new Error(`The external route ${local} does not exist`);
    }
    return route;
  }
}

export default class ContractEngine extends Engine {
  buildInstance(options = {}) {
    this.ensureInitializers();
    return ContractEngineInstance.create({ ...options, base: this });
  }
}
