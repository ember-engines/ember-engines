// Registers v2 engines with a no-compat Ember app.
//
// With @embroider/compat, the generated `@embroider/virtual/compat-modules`
// does this. A strict-resolver app doesn't import that module, so this plugin
// serves `virtual:ember-engines` instead:
//
//   import { modules } from 'virtual:ember-engines';
//   class App extends Application { modules = { ...appModules, ...modules }; }
//
// `modules` holds every routable engine's route map and every eager engine
// (routable or routeless), keyed for Ember's strict resolver. Lazy engines go
// in `globalThis._embroiderEngineBundles_` instead, in the shape compat emits:
// `{ names, load }`, where `load()` imports the engine and resolves to the
// modules to add. @embroider/router reads that global when one of a lazy
// engine's routes is first entered, so `modules` only holds loaded modules.
// Engines are found by keyword (`ember-engine`) anywhere in the app's addon
// graph. That includes engines that only another engine depends on, because
// Ember's router builds every routable engine instance from the root owner.
//
// When the root package is itself an engine, its demo app and tests are the
// host. It's registered from `src/`, eagerly, so they run the engine's source
// the same way a real host would run its build.

import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';

const VIRTUAL_ID = 'virtual:ember-engines';
const RESOLVED_ID = `\0${VIRTUAL_ID}`;

function readPackage(dir) {
  return JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
}

function packageDir(name, fromDir) {
  for (let dir = fromDir; ; dir = dirname(dir)) {
    let candidate = join(dir, 'node_modules', name, 'package.json');
    if (existsSync(candidate)) return realpathSync(dirname(candidate));
    if (dirname(dir) === dir) return undefined;
  }
}

// Every ember-addon the app can reach, with the package that depends on it.
// The walk follows v2 addons' dependencies only: a v1 addon can't hold a v2
// addon we could load anyway.
export function discoverAddons(root) {
  let addons = [];
  let seen = new Set();

  function walk(dir, isRoot) {
    let pkg = readPackage(dir);
    let names = Object.keys({
      ...pkg.dependencies,
      ...(isRoot ? pkg.devDependencies : {}),
    });

    for (let name of names) {
      let depDir = packageDir(name, dir);
      if (!depDir || seen.has(depDir)) continue;
      seen.add(depDir);

      let dep = readPackage(depDir);
      if (!(dep.keywords ?? []).includes('ember-addon')) continue;
      addons.push({ pkg: dep, dir: depDir, from: dir });

      if (dep['ember-addon']?.version === 2) walk(depDir, false);
    }
  }

  walk(root, true);
  return addons;
}

export function discoverEngines(root) {
  let engines = new Map();

  let self = readPackage(root);
  if ((self.keywords ?? []).includes('ember-engine')) {
    engines.set(self.name, {
      name: self.name,
      dir: root,
      from: root,
      lazy: false,
      routable: Boolean(self.exports?.['./routes']),
      fromSource: true,
    });
  }

  for (let { pkg: dep, dir: depDir, from } of discoverAddons(root)) {
    if (!dep.keywords.includes('ember-engine')) continue;

    let meta = dep['ember-addon'] ?? {};
    if (meta.version !== 2) {
      throw new Error(
        `${dep.name} is a v1 engine. v1 engines only build with @embroider/compat.`,
      );
    }
    let existing = engines.get(dep.name);
    if (existing?.fromSource) continue;
    if (existing && existing.dir !== depDir) {
      throw new Error(
        `Two copies of engine ${dep.name}: ${existing.dir} and ${depDir}. Engines are registered by name, so only one can be mounted.`,
      );
    }
    engines.set(dep.name, {
      name: dep.name,
      dir: depDir,
      from,
      lazy: Boolean(meta['lazy-engine']),
      // A routeless engine (rendered with {{mount}}) exports no route map.
      routable: Boolean(dep.exports?.['./routes']),
    });
  }

  return [...engines.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function engines({ root = process.cwd(), disabled = false } = {}) {
  let found = [];

  return {
    name: 'ember-engines',
    enforce: 'pre',

    config() {
      found = disabled ? [] : discoverEngines(root);
    },

    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID;
    },

    async load(id) {
      if (id !== RESOLVED_ID) return;

      let imports = [];
      let modules = [];
      let bundles = [];

      for (let [i, engine] of found.entries()) {
        let importer = join(engine.from, 'package.json');
        let specifier = (module) => (engine.fromSource ? `./src/${module}` : `${engine.name}/${module}`);
        let entry = await this.resolve(specifier('engine'), importer);
        if (!entry) {
          throw new Error(`Engine ${engine.name} must export ./engine (checked from ${engine.from}).`);
        }

        // The router loads a lazy engine when one of its routes is entered, so a
        // lazy engine must have a route map.
        if (engine.lazy && !engine.routable) {
          throw new Error(`Lazy engine ${engine.name} must export ./routes (checked from ${engine.from}).`);
        }
        if (engine.routable) {
          let routes = await this.resolve(specifier('routes'), importer);
          if (!routes) {
            throw new Error(`Engine ${engine.name} exports ./routes, but it doesn't resolve (checked from ${engine.from}).`);
          }
          imports.push(`import routes${i} from ${JSON.stringify(routes.id)};`);
          modules.push(`  ${JSON.stringify(`./route-maps/${engine.name}`)}: routes${i},`);
        }

        let key = JSON.stringify(`./engines/${engine.name}`);
        if (engine.lazy) {
          bundles.push(
            `  { names: [${JSON.stringify(engine.name)}], load: async () => ({ default: { ${key}: await import(${JSON.stringify(entry.id)}) } }) },`,
          );
        } else {
          imports.push(`import * as engine${i} from ${JSON.stringify(entry.id)};`);
          modules.push(`  ${key}: engine${i},`);
        }
      }

      return [
        ...imports,
        '',
        ...(bundles.length ? [`(globalThis._embroiderEngineBundles_ ??= []).push(\n${bundles.join('\n')}\n);`, ''] : []),
        `export const engines = ${JSON.stringify(found.map(({ name, lazy }) => ({ name, lazy })))};`,
        '',
        `export const modules = {\n${modules.join('\n')}\n};`,
        '',
      ].join('\n');
    },
  };
}
