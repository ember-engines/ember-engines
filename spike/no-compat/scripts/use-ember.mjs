// Points the whole workspace at another ember-source, as an ember-try scenario
// would. Every package must get the same copy: the runtime's own dev copy
// would otherwise answer its `@ember/*` imports. For CI: it edits the tracked
// pnpm-workspace.yaml, and the install then rewrites the lockfile.
//
//   node scripts/use-ember.mjs 7.4.2 && pnpm install --no-frozen-lockfile
import { readFileSync, writeFileSync } from 'node:fs';

const [version] = process.argv.slice(2);
if (!version) throw new Error('Usage: node scripts/use-ember.mjs <ember-source version>');

const file = new URL('../pnpm-workspace.yaml', import.meta.url);
const yaml = readFileSync(file, 'utf8');
if (!yaml.includes('\noverrides:\n')) throw new Error('pnpm-workspace.yaml has no overrides block');

const override = `  ember-source: ${JSON.stringify(version)}\n`;
const updated = /^ {2}ember-source: .*\n/m.test(yaml)
  ? yaml.replace(/^ {2}ember-source: .*\n/m, override)
  : yaml.replace('\noverrides:\n', `\noverrides:\n${override}`);
writeFileSync(file, updated);
