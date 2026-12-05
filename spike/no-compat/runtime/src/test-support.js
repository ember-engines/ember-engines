import { getContext } from '@ember/test-helpers';
import { associateDestroyableChild } from '@ember/destroyable';

/**
 * Boots the named engine before each test and sets it as `this.engine`. Look
 * the engine's routes, controllers and services up there, and render its
 * components with `render(template, { owner: this.engine })`. Call it after one
 * of ember-qunit's `setup*Test()` functions.
 *
 * The same API as v1's `ember-engines/test-support`.
 */
export function setupEngine(hooks, engineName) {
  hooks.beforeEach(async function () {
    if (this.engine !== undefined) {
      throw new Error(
        'You cannot use `setupEngine` twice for the same test setup. If you need to set up multiple engines, use `loadEngine` directly.',
      );
    }

    this.engine = await loadEngine(engineName);
  });
}

/**
 * Builds and boots an instance of the named engine from the test's owner, the
 * way the router does when it mounts the engine: routable, with the engine's
 * name as its mount point. A lazy engine is loaded first.
 */
export async function loadEngine(engineName) {
  let { owner } = getContext();

  // Before any registry lookup: the registry would cache a lazy engine's
  // loader as the engine.
  await loadLazyEngine(owner, engineName);

  let engine = owner.buildChildEngineInstance(engineName, {
    routable: true,
    mountPoint: engineName,
  });
  // Destroyed before the test's owner, as the router does with engines it
  // mounts.
  associateDestroyableChild(owner, engine);
  await engine.boot();

  return engine;
}

// What @embroider/router does when a lazy engine's route is first entered: a
// lazy engine is registered as a loader, `() => import(...)`, until then. An
// Engine class always has a prototype; a loader doesn't.
async function loadLazyEngine(owner, engineName) {
  let resolver = owner.lookup('resolver:current');
  let loader = resolver.resolve(`engine:${engineName}`);
  if (typeof loader !== 'function' || 'prototype' in loader) return;

  resolver.addModules({ [`./engines/${engineName}`]: await loader() });
}
