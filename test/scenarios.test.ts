import { describe, expect, it } from 'vitest';
import { diffTokens, impactOf } from '../src/index.js';
import { fixture } from './helpers.js';

describe('example scenarios', () => {
  it('refactor: re-pointed aliases are not visual changes', () => {
    const report = diffTokens(fixture('refactor-v1.json'), fixture('refactor-v2.json'));
    expect(report.summary.byImpact).toEqual({ value: 1, indirect: 0, reference: 3, type: 1, unresolved: 0 });
    expect(report.changes.find((c) => c.path === 'radius.control')).toMatchObject({ impact: 'type', old: { type: 'dimension' }, new: { type: 'borderRadius' } });
  });

  it('legacy: Style Dictionary files with .value references', () => {
    const report = diffTokens(fixture('legacy-v1.json'), fixture('legacy-v2.json'));
    expect(impactOf(report, 'color.base.orange').affected.map((c) => c.path)).toEqual(['button.primary.background', 'color.brand.primary']);
    expect(report.diagnostics).toEqual([expect.objectContaining({ code: 'missing-reference', path: 'color.accent', reference: 'color.base.amber' })]);
  });

  it('broken: self-reference, three-token loop and a typo, with real changes intact', () => {
    const report = diffTokens(fixture('broken-v1.json'), fixture('broken-v2.json'));
    expect(report.diagnostics.map((d) => d.cycle ?? d.reference)).toEqual([
      ['semantic.color.brand.accent', 'semantic.color.brand.accent'],
      'color.gray.400',
      ['semantic.color.focus.halo', 'semantic.color.focus.ring', 'semantic.color.focus.outline', 'semantic.color.focus.halo'],
    ]);
    expect(impactOf(report, 'color.red.600').affected.map((c) => c.new?.value)).toEqual(['#b91c1c', '#b91c1c']);
  });
});
