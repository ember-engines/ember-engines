// Runs one suite host's tests. Given a known-failures file, it passes only when
// the failing tests are exactly the ones listed, so the run stays useful on an
// ember-source with known upstream bugs.
//
//   node scripts/test-suite-host.mjs suite-host [suite/known-failures/<file>.txt]
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';

const [host, knownFailuresFile] = process.argv.slice(2);
if (!host) throw new Error('Usage: node scripts/test-suite-host.mjs <host> [known-failures file]');

let output = '';
const child = spawn('pnpm', ['--filter', host, 'test'], { stdio: ['ignore', 'pipe', 'inherit'] });
child.stdout.on('data', (chunk) => {
  output += chunk;
  process.stdout.write(chunk);
});
const code = await new Promise((resolve) => child.on('close', resolve));

if (!knownFailuresFile) process.exit(code);

const lines = (text) => text.split('\n').map((line) => line.trim());
const testName = (line) => line.replace(/^not ok \d+ .*? - \[\d+ ms\] - /, '').replace(' (compat host)', '');
const failed = lines(output).filter((line) => line.startsWith('not ok ')).map(testName).sort();
const known = lines(readFileSync(knownFailuresFile, 'utf8')).filter((line) => line && !line.startsWith('#')).sort();

if (!/^# tests \d+/m.test(output)) {
  console.error(`\n${host}: the tests didn't run.`);
  process.exit(1);
}
if (JSON.stringify(failed) !== JSON.stringify(known)) {
  console.error(`\n${host}: expected exactly the failures in ${knownFailuresFile}.`);
  console.error(`Failed:\n${failed.map((n) => `  ${n}`).join('\n') || '  (none)'}`);
  console.error(`Known:\n${known.map((n) => `  ${n}`).join('\n')}`);
  process.exit(1);
}
console.log(`\n${host}: only the ${known.length} known failures from ${knownFailuresFile}.`);
