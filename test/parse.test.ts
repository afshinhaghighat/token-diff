import { describe, expect, it } from 'vitest';
import { extractReferences, normalizePath, parseTokens, TokenParseError } from '../src/index.js';

describe('normalizePath', () => {
  it('trims segments and strips a trailing .value', () => {
    expect(normalizePath(' color . blue.500 ')).toBe('color.blue.500');
    expect(normalizePath('color.blue.500.value')).toBe('color.blue.500');
    expect(normalizePath('color.blue.$value')).toBe('color.blue');
  });
});

describe('extractReferences', () => {
  it('finds whole, embedded and nested references once each', () => {
    expect(extractReferences('{a.b}')).toEqual(['a.b']);
    expect(extractReferences('1px solid {color.border} {color.border}')).toEqual(['color.border']);
    expect(extractReferences({ x: ['{a}', { y: '{b.value}' }] })).toEqual(['a', 'b']);
    expect(extractReferences(42)).toEqual([]);
  });
});

describe('parseTokens', () => {
  it('flattens DTCG documents and inherits $type from groups', () => {
    const { format, tokens } = parseTokens({
      color: { $type: 'color', blue: { 500: { $value: '#00f', $description: 'Blue' } } },
      size: { sm: { $value: '4px', $type: 'dimension' } },
    });
    expect(format).toBe('dtcg');
    expect(tokens.get('color.blue.500')).toEqual({
      path: 'color.blue.500',
      raw: '#00f',
      type: 'color',
      description: 'Blue',
      references: [],
    });
    expect(tokens.get('size.sm')?.type).toBe('dimension');
  });

  it('reads legacy Style Dictionary files', () => {
    const { format, tokens } = parseTokens({ color: { base: { value: '#fff', type: 'color' }, alias: { value: '{color.base.value}' } } });
    expect(format).toBe('legacy');
    expect(tokens.get('color.alias')?.references).toEqual(['color.base']);
    expect(tokens.get('color.base')?.type).toBe('color');
  });

  it('reports invalid names and stray values without dropping valid tokens', () => {
    const { tokens, diagnostics } = parseTokens({ ok: { $value: 1 }, 'bad{name}': { $value: 2 }, stray: 'x' });
    expect([...tokens.keys()]).toEqual(['ok']);
    expect(diagnostics.map((d) => [d.code, d.severity])).toEqual([
      ['invalid-token', 'error'],
      ['invalid-token', 'warning'],
    ]);
  });

  it('reports duplicate paths after normalization', () => {
    const { diagnostics } = parseTokens({ a: { $value: 1 }, ' a ': { $value: 2 } });
    expect(diagnostics[0]?.code).toBe('duplicate-token');
  });

  it('throws TokenParseError for non-JSON strings', () => {
    expect(() => parseTokens('{nope')).toThrow(TokenParseError);
    expect(() => parseTokens('[1,2]')).toThrow(/JSON object/);
  });
});
