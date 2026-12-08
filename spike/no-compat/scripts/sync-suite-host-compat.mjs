// suite/host-compat runs the same dummy app and tests as suite/host; only its
// app.js, config and test-helper.js are its own. Everything else is copied here
// on each build, not committed, so the two hosts can't drift. Test modules get
// " (compat host)" appended, as scripts/sync-compat-suite.mjs does for host-compat.
import { cpSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const from = fileURLToPath(new URL('../suite/host/', import.meta.url));
const to = fileURLToPath(new URL('../suite/host-compat/', import.meta.url));
const own = new Set(['app/app.js', 'app/config', 'tests/index.html', 'tests/test-helper.js']);
const isOwn = (path) => own.has(relative(to, path).split(sep).join('/'));

for (let dir of ['app', 'tests']) {
  for (let entry of readdirSync(join(to, dir))) {
    let path = join(to, dir, entry);
    if (!isOwn(path)) rmSync(path, { recursive: true });
  }

  cpSync(join(from, dir), join(to, dir), {
    recursive: true,
    filter: (source) => !own.has(relative(from, source).split(sep).join('/')),
  });
}

for (let file of readdirSync(join(to, 'tests'), { recursive: true })) {
  if (!file.endsWith('-test.js')) continue;
  let path = join(to, 'tests', file);
  let source = readFileSync(path, 'utf8');
  writeFileSync(path, source.replace(/\bmodule\(\s*'([^']+)'/, "module('$1 (compat host)'"));
}
