import { describe, expect, it } from 'vitest';
import { getDependents, loadTokens } from '../src/index.js';

describe('resolveTokens', () => {
  it('resolves chains, embedded references and composite values', () => {
    const set = loadTokens({
      base: { $value: '#111' },
      alias: { $value: '{base}' },
      alias2: { $value: '{alias}' },
      border: { $value: '1px solid {alias2}' },
      size: { $value: 16 },
      type: { $value: { fontSize: '{size}', weights: ['{size}', 700] } },
    });
    expect(set.tokens.get('alias2')?.value).toBe('#111');
    expect(set.tokens.get('border')?.value).toBe('1px solid #111');
    expect(set.tokens.get('type')?.value).toEqual({ fontSize: 16, weights: [16, 700] });
    expect(set.diagnostics).toEqual([]);
  });

  it('reports a circular reference once, by its path, and blocks dependents only', () => {
    const set = loadTokens({
      a: { $value: '{b}' },
      b: { $value: '{c}' },
      c: { $value: '{a}' },
      dependsOnLoop: { $value: '{b}' },
      fine: { $value: 'red' },
    });
    const cycles = set.diagnostics.filter((d) => d.code === 'circular-reference');
    expect(cycles).toHaveLength(1);
    expect(cycles[0]).toMatchObject({ path: 'a', cycle: ['a', 'b', 'c', 'a'], message: 'Circular reference: a → b → c → a' });
    expect(set.tokens.get('dependsOnLoop')).toMatchObject({ status: 'error', blockedBy: ['a', 'b', 'c'] });
    expect(set.tokens.get('fine')).toMatchObject({ status: 'ok', value: 'red' });
  });

  it('detects self references', () => {
    const set = loadTokens({ me: { $value: '{me}' } });
    expect(set.diagnostics[0]).toMatchObject({ code: 'circular-reference', cycle: ['me', 'me'] });
  });

  it('reports missing references at the token that wrote them', () => {
    const set = loadTokens({ a: { $value: '{ghost}' }, b: { $value: '{a}' } });
    expect(set.diagnostics).toEqual([
      expect.objectContaining({ code: 'missing-reference', path: 'a', reference: 'ghost' }),
    ]);
    expect(set.tokens.get('b')).toMatchObject({ status: 'error', blockedBy: ['{ghost}'] });
  });

  it('lists direct and transitive dependents', () => {
    const set = loadTokens({ a: { $value: 1 }, b: { $value: '{a}' }, c: { $value: '{b}' }, d: { $value: '{a} {c}' } });
    expect(getDependents(set, 'a', { transitive: false })).toEqual(['b', 'd']);
    expect(getDependents(set, 'a')).toEqual(['b', 'c', 'd']);
    expect(getDependents(set, 'd')).toEqual([]);
  });
});
