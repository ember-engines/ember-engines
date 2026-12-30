// host-compat runs exactly the host's suites. The copies are generated, not
// committed, so the two can't drift.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const suites = {
  'acceptance/engines-test.js': 'Acceptance | engines',
  'integration/engine-runtime-test.js': 'Integration | engine runtime',
};

for (let [file, name] of Object.entries(suites)) {
  let source = readFileSync(new URL(`../host/tests/${file}`, import.meta.url), 'utf8');
  let target = new URL(`../host-compat/tests/${file}`, import.meta.url);
  mkdirSync(new URL('.', target), { recursive: true });
  writeFileSync(target, source.replace(`module('${name}'`, `module('${name} (compat host)'`));
}
