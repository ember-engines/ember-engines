// v1's lazy-engine tests stubbed ember-asset-loader, which saw every engine
// bundle load. A v2 lazy engine loads with one dynamic import, its CSS
// included, through its bundle in `globalThis._embroiderEngineBundles_` (from
// `virtual:ember-engines` without compat, from compat's modules with it). This
// wraps every bundle's load, so `this.loadEvents` lists each load by engine
// name and `this.engineLoads.error` makes loads fail. Eager engines have no
// bundle, so a load of one would mean it isn't eager.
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

    // Each router loads a bundle again, even one an earlier test loaded.
    for (let bundle of globalThis._embroiderEngineBundles_ ?? []) {
      let { load } = bundle;
      bundle.load = wrap(bundle.names.join(','), load);
      restores.push(() => (bundle.load = load));
    }

    this.restoreEngineLoads = () => restores.forEach((restore) => restore());
  });

  hooks.afterEach(function () {
    this.restoreEngineLoads();
  });
}
