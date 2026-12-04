// Install smoke test: packs the library, installs the tarball into a clean
// consumer project, and checks ESM, CommonJS, TypeScript types and the CLI.
// Usage: npm run build && npm run smoke
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], shell: process.platform === 'win32' });
const step = (msg) => console.log(`\n▸ ${msg}`);

const work = mkdtempSync(join(tmpdir(), 'token-diff-smoke-'));
try {
  step('npm pack');
  const tarball = JSON.parse(run(npm, ['pack', '--json', '--pack-destination', work], root))[0].filename;
  console.log(tarball);

  step('install into a clean consumer');
  const app = join(work, 'consumer');
  cpSync(join(root, 'examples'), join(app, 'fixtures'), { recursive: true });
  writeFileSync(join(app, 'package.json'), JSON.stringify({ name: 'consumer', private: true, type: 'module' }));
  run(npm, ['install', '--no-audit', '--no-fund', join(work, tarball)], app);

  step('ESM import');
  writeFileSync(
    join(app, 'esm.mjs'),
    `import { diffTokens, impactOf } from 'token-diff';
import { readFileSync } from 'node:fs';
const r = diffTokens(readFileSync('fixtures/tokens-v1.json', 'utf8'), readFileSync('fixtures/tokens-v2.json', 'utf8'));
if (impactOf(r, 'color.blue.600').affected.length !== 4) throw new Error('unexpected ESM result');
console.log('ok', r.summary.changed, 'changed');`,
  );
  console.log(run('node', ['esm.mjs'], app).trim());

  step('CommonJS require');
  writeFileSync(
    join(app, 'cjs.cjs'),
    `const { loadTokens, getDependents } = require('token-diff');
const set = loadTokens(require('./fixtures/tokens-v1.json'));
if (!getDependents(set, 'color.blue.600').includes('semantic.color.brand.primary')) throw new Error('unexpected CJS result');
console.log('ok', set.tokens.size, 'tokens');`,
  );
  console.log(run('node', ['cjs.cjs'], app).trim());

  step('TypeScript types');
  writeFileSync(
    join(app, 'types.ts'),
    `import { diffTokens, type DiffReport, type TokenChange } from 'token-diff';
const report: DiffReport = diffTokens({ a: { $value: 1 } }, { a: { $value: 2 } });
const first: TokenChange | undefined = report.changes[0];
const impact: 'value' | 'indirect' | 'reference' | 'type' | 'unresolved' | undefined = first?.impact;
export { impact };`,
  );
  writeFileSync(
    join(app, 'tsconfig.json'),
    JSON.stringify({ compilerOptions: { strict: true, noEmit: true, module: 'NodeNext', moduleResolution: 'NodeNext', target: 'ES2022', skipLibCheck: false, types: [] }, files: ['types.ts'] }),
  );
  run('node', [join(root, 'node_modules/typescript/bin/tsc'), '-p', '.'], app);
  console.log('ok');

  step('CLI via npx');
  const out = run(npm, ['exec', '--', 'token-diff', 'fixtures/tokens-v1.json', 'fixtures/tokens-v2.json', '--token', 'color.blue.600'], app);
  if (!out.includes('4 affected aliases')) throw new Error(`unexpected CLI output:\n${out}`);
  console.log(out.trim());

  console.log('\n✔ smoke test passed');
} finally {
  rmSync(work, { recursive: true, force: true });
}
