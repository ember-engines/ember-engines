import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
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
  assert.doesNotMatch(source, /import\(/);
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

test('a lazy engine is a bundle until its first visit, with its route map eager', async (t) => {
  let root = engineRoot({ name: 'my-app', dependencies: { 'my-blog': '*' } });
  t.after(() => rmSync(root, { recursive: true }));
  let blog = join(root, 'node_modules', 'my-blog');
  mkdirSync(blog, { recursive: true });
  writeFileSync(
    join(blog, 'package.json'),
    JSON.stringify({
      name: 'my-blog',
      keywords: ['ember-addon', 'ember-engine'],
      exports: { './engine': './dist/engine.js', './routes': './dist/routes.js' },
      'ember-addon': { version: 2, 'lazy-engine': true },
    }),
  );

  let { source } = await virtualModule(root);
  assert.match(source, /^import routes0 from /m);
  assert.doesNotMatch(source, /import \* as engine0/);
  let entry = JSON.stringify(join(root, 'my-blog/engine.js'));
  assert.doesNotMatch(source.slice(source.indexOf('export const modules')), /"\.\/engines\/my-blog"/);
  assert.ok(
    source.includes(`{ names: ["my-blog"], load: async () => ({ default: { "./engines/my-blog": await import(${entry}) } }) },`),
    source,
  );
});
