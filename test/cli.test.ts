import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Runs the built CLI: `npm test` builds first.
const root = fileURLToPath(new URL('..', import.meta.url));
const cli = (...args: string[]) => spawnSync(process.execPath, [join(root, 'dist/cli.js'), ...args], { cwd: root, encoding: 'utf8' });
const V1 = 'examples/tokens-v1.json';
const V2 = 'examples/tokens-v2.json';

describe('cli', () => {
  it('prints a text report by default', () => {
    const r = cli(V1, V2);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('~ color.blue.600  #2563eb → #4f46e5  [value]');
    expect(r.stdout).toContain('4 added, 1 removed, 14 changed, 27 unchanged, 2 errors');
  });

  it('writes markdown and json', () => {
    const dir = mkdtempSync(join(tmpdir(), 'token-diff-'));
    const out = join(dir, 'report.md');
    expect(cli(V1, V2, '--format', 'markdown', '--out', out).status).toBe(0);
    expect(readFileSync(out, 'utf8')).toContain('## Design token diff');
    const json = JSON.parse(cli(V1, V2, '-f', 'json').stdout);
    expect(json.schemaVersion).toBe(1);
    expect(json.summary.changed).toBe(14);
  });

  it('shows the impact of a single token', () => {
    const r = cli(V1, V2, '--token', 'color.blue.600');
    expect(r.stdout).toContain('4 affected aliases');
    expect(r.stdout).toContain('~ semantic.color.brand.primary  #2563eb → #4f46e5');
  });

  it('uses exit codes for CI gates', () => {
    expect(cli(V1, V1, '--fail-on-change').status).toBe(0);
    expect(cli(V1, V2, '--fail-on-change').status).toBe(1);
    expect(cli(V1, V2, '--fail-on-error').status).toBe(1);
    expect(cli(V1).status).toBe(2);
    expect(cli(V1, V2, '--format', 'xml').status).toBe(2);
  });

  it('explains unreadable input', () => {
    const dir = mkdtempSync(join(tmpdir(), 'token-diff-'));
    const bad = join(dir, 'bad.json');
    writeFileSync(bad, '{ not json');
    const r = cli(V1, bad);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/new tokens is not valid JSON/);
    expect(cli(V1, join(dir, 'missing.json')).stderr).toMatch(/Cannot read input/);
  });

  it('prints help and version', () => {
    expect(cli('--help').stdout).toContain('Usage');
    const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
    expect(cli('--version').stdout.trim()).toBe(version);
  });
});
