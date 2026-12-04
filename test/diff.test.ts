import { describe, expect, it } from 'vitest';
import { diffTokens, impactOf, loadTokens } from '../src/index.js';
import { fixture } from './helpers.js';

const v1 = fixture('tokens-v1.json');
const v2 = fixture('tokens-v2.json');

describe('diffTokens', () => {
  it('classifies added, removed and changed tokens', () => {
    const report = diffTokens({ a: { $value: 1 }, b: { $value: 2 } }, { b: { $value: 3 }, c: { $value: 4 } });
    expect(report.changes.map((c) => [c.path, c.kind, c.impact])).toEqual([
      ['a', 'removed', undefined],
      ['b', 'changed', 'value'],
      ['c', 'added', undefined],
    ]);
    expect(report.summary).toMatchObject({ added: 1, removed: 1, changed: 1, unchanged: 0 });
  });

  it('separates indirect, reference and type changes', () => {
    const report = diffTokens(
      { base: { $value: '#000' }, white: { $value: '#fff' }, alias: { $value: '{base}' }, ref: { $value: '{white}' }, t: { $value: 1, $type: 'number' } },
      { base: { $value: '#111' }, white: { $value: '#fff' }, white2: { $value: '#fff' }, alias: { $value: '{base}' }, ref: { $value: '{white2}' }, t: { $value: 1, $type: 'dimension' } },
    );
    const impact = Object.fromEntries(report.changes.filter((c) => c.kind === 'changed').map((c) => [c.path, c.impact]));
    expect(impact).toEqual({ base: 'value', alias: 'indirect', ref: 'reference', t: 'type' });
    expect(report.changes.find((c) => c.path === 'alias')?.causes).toEqual(['base']);
  });

  it('accepts JSON strings and pre-loaded sets', () => {
    const a = diffTokens(JSON.stringify(v1), loadTokens(v2));
    const b = diffTokens(v1, v2);
    expect(a).toEqual(b);
  });

  // Acceptance: changing a base color shows the affected aliases and their old and new values.
  it('shows every alias affected by a base color change with old and new values', () => {
    const report = diffTokens(v1, v2);
    const { change, affected } = impactOf(report, 'color.blue.600');
    expect(change).toMatchObject({ impact: 'value', old: { value: '#2563eb' }, new: { value: '#4f46e5' } });
    expect(affected.map((c) => [c.path, c.old?.value, c.new?.value])).toEqual([
      ['semantic.button.primary.background', '#2563eb', '#4f46e5'],
      ['semantic.button.secondary.border', '1px solid #2563eb', '1px solid #4f46e5'],
      ['semantic.button.secondary.text', '#2563eb', '#4f46e5'],
      ['semantic.color.brand.primary', '#2563eb', '#4f46e5'],
    ]);
    expect(affected.every((c) => c.causes.includes('color.blue.600'))).toBe(true);
  });

  // Acceptance: a circular reference is identified by its path while unrelated color changes remain visible.
  it('reports the circular reference by path and keeps unrelated changes', () => {
    const report = diffTokens(v1, v2);
    const cycle = report.diagnostics.find((d) => d.code === 'circular-reference');
    expect(cycle).toMatchObject({
      side: 'new',
      path: 'semantic.color.surface.overlay',
      cycle: ['semantic.color.surface.overlay', 'semantic.color.surface.scrim', 'semantic.color.surface.overlay'],
    });
    const paths = report.changes.map((c) => c.path);
    expect(paths).toContain('color.gray.100');
    expect(paths).toContain('semantic.color.border.default');
    expect(report.summary.errors).toBe(2);
  });

  it('flags a removed token that is still referenced', () => {
    const report = diffTokens(v1, v2);
    expect(report.changes.find((c) => c.path === 'color.green.600')).toMatchObject({
      kind: 'removed',
      dependents: ['semantic.color.feedback.success'],
    });
    expect(report.changes.find((c) => c.path === 'semantic.color.feedback.success')).toMatchObject({
      impact: 'unresolved',
      new: { status: 'error', value: undefined },
    });
  });

});
