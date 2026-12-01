import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { publicAssets } from '../vite.mjs';

// The host depends on blog, whose `public-assets` include an image.
const hostDir = new URL('../../host/', import.meta.url).pathname;
const { createServer } = await import(
  pathToFileURL(createRequire(hostDir).resolve('vite')).href
);

for (const base of ['/', '/demo/']) {
  test(`the dev server serves an engine's public assets, with base ${base}`, async () => {
    const server = await createServer({
      root: hostDir,
      base,
      configFile: false,
      logLevel: 'silent',
      plugins: [publicAssets({ root: hostDir })],
      server: { port: 0 },
    });
    await server.listen();

    try {
      const origin = server.resolvedUrls.local[0];
      const asset = await fetch(new URL('blog/images/badge.svg', origin));

      assert.equal(asset.status, 200);
      assert.equal(asset.headers.get('content-type'), 'image/svg+xml');
      assert.match(await asset.text(), /<svg/);

      const missing = await fetch(new URL('blog/images/missing.svg', origin));
      assert.notEqual(missing.headers.get('content-type'), 'image/svg+xml');
    } finally {
      await server.close();
    }
  });
}

// An app depending on two v2 addons that both declare /shared/logo.svg.
function appWithClashingAddons({ sameFile = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'public-assets-'));
  const write = (file, contents) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), contents);
  };
  write('package.json', JSON.stringify({ name: 'app', dependencies: { one: '*', two: '*' } }));
  for (const name of ['one', 'two']) {
    write(
      `node_modules/${name}/package.json`,
      JSON.stringify({
        name,
        version: '1.0.0',
        keywords: ['ember-addon'],
        'ember-addon': { version: 2, 'public-assets': { './logo.svg': '/shared/logo.svg' } },
      }),
    );
    write(`node_modules/${name}/logo.svg`, sameFile ? '<svg/>' : `<svg id="${name}"/>`);
  }
  return root;
}

test('two addons declaring different files at one URL is an error', () => {
  const root = appWithClashingAddons();
  try {
    const plugin = publicAssets({ root });
    assert.throws(
      () => plugin.configResolved({ publicDir: join(root, 'public') }),
      /one@1\.0\.0 .* and two@1\.0\.0 .* both declare the public asset \/shared\/logo\.svg, with different files/,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the app's own public file still wins over the addons'", () => {
  const root = appWithClashingAddons();
  try {
    mkdirSync(join(root, 'public/shared'), { recursive: true });
    writeFileSync(join(root, 'public/shared/logo.svg'), '<svg/>');
    const plugin = publicAssets({ root });
    assert.doesNotThrow(() => plugin.configResolved({ publicDir: join(root, 'public') }));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('two copies of the same file at one URL are fine', () => {
  const root = appWithClashingAddons({ sameFile: true });
  try {
    const plugin = publicAssets({ root });
    assert.doesNotThrow(() => plugin.configResolved({ publicDir: join(root, 'public') }));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
