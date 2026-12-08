import { getApplication } from '@ember/test-helpers';

// v1's lazy-engine tests stubbed ember-asset-loader, which saw every engine
// bundle load. A v2 lazy engine loads with one dynamic import, its CSS
// included: without compat, the loader the app's `modules` holds (from
// `virtual:ember-engines`); with compat, one of compat's bundles. This wraps
// every lazy engine's real loader, so `this.loadEvents` lists each load by
// engine name and `this.engineLoads.error` makes loads fail. Eager engines have
// no loader, so a load of one would mean it isn't eager.
export function setupEngineLoads(hooks) {
  hooks.beforeEach(function () {
    let loadEvents = (this.loadEvents = []);
    let control = (this.engineLoads = { error: undefined });
    let wrap = (name, load) => async () => {
      if (control.error) throw control.error;
      loadEvents.push(name);
      return load();
    };
    let restores = [];

    let modules = getApplication().modules;
    if (modules) {
      // Once an engine loads, the resolver holds the engine instead of its
      // loader, for the rest of the run. The app's own `modules` keeps the
      // loader, so each test starts from it.
      let resolver = this.owner.lookup('resolver:current');
      for (let [key, loader] of Object.entries(modules)) {
        if (!key.startsWith('./engines/') || typeof loader !== 'function' || 'prototype' in loader) continue;
        resolver.addModules({ [key]: wrap(key.slice('./engines/'.length), loader) });
        restores.push(() => resolver.addModules({ [key]: loader }));
      }
    } else {
      // Each router loads a bundle again, even one an earlier test loaded.
      for (let bundle of globalThis._embroiderEngineBundles_ ?? []) {
        let { load } = bundle;
        bundle.load = wrap(bundle.names.join(','), load);
        restores.push(() => (bundle.load = load));
      }
    }

    this.restoreEngineLoads = () => restores.forEach((restore) => restore());
  });

  hooks.afterEach(function () {
    this.restoreEngineLoads();
  });
}
