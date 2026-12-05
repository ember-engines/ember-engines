import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { discoverEngines, engines } from '../vite.mjs';

function engineRoot(pkg) {
  let root = mkdtempSync(join(tmpdir(), 'root-engine-'));
  writeFileSync(join(root, 'package.json'), JSON.stringify(pkg));
  return root;
}

async function virtualModule(root) {
  let plugin = engines({ root });
  plugin.config();
  let resolved = [];
  let source = await plugin.load.call(
    {
      async resolve(specifier, importer) {
        resolved.push([specifier, importer]);
        return { id: join(root, `${specifier}.js`) };
      },
    },
    '\0virtual:ember-engines',
  );
  return { source, resolved };
}

test("a routable engine's own demo app registers it from source, eagerly", async (t) => {
  let root = engineRoot({
    name: 'my-engine',
    keywords: ['ember-addon', 'ember-engine'],
    exports: { './engine': './dist/engine.js', './routes': './dist/routes.js' },
    'ember-addon': { version: 2, 'lazy-engine': true },
  });
  t.after(() => rmSync(root, { recursive: true }));

  assert.deepEqual(discoverEngines(root), [
    { name: 'my-engine', dir: root, from: root, lazy: false, routable: true, fromSource: true },
  ]);

  let { source, resolved } = await virtualModule(root);
  assert.deepEqual(
    resolved.map(([specifier]) => specifier),
    ['./src/engine', './src/routes'],
  );
  assert.match(source, /"\.\/route-maps\/my-engine": routes0/);
  assert.match(source, /"\.\/engines\/my-engine": engine0/);
  assert.match(source, /export const bundles = \[\s*\];/);
});

test('a routeless engine registers no route map', async (t) => {
  let root = engineRoot({
    name: 'my-widget',
    keywords: ['ember-addon', 'ember-engine'],
    exports: { './engine': './dist/engine.js' },
    'ember-addon': { version: 2 },
  });
  t.after(() => rmSync(root, { recursive: true }));

  let { source } = await virtualModule(root);
  assert.doesNotMatch(source, /route-maps/);
  assert.match(source, /"\.\/engines\/my-widget": engine0/);
});

test('an app is not an engine', (t) => {
  let root = engineRoot({ name: 'my-app', keywords: [] });
  t.after(() => rmSync(root, { recursive: true }));

  assert.deepEqual(discoverEngines(root), []);
});
