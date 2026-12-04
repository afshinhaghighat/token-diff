import { describe, expect, it } from 'vitest';
import { diffTokens, loadTokens, toCssVariables, toMarkdown, toText } from '../src/index.js';
import { fixture } from './helpers.js';

const v1 = fixture('tokens-v1.json');
const v2 = fixture('tokens-v2.json');

describe('toText', () => {
  it('matches the example report snapshot', () => {
    expect(toText(diffTokens(v1, v2))).toMatchSnapshot();
  });
});

describe('toMarkdown', () => {
  it('renders summary, diagnostics and tables', () => {
    const md = toMarkdown(diffTokens(v1, v2));
    expect(md).toContain('## Design token diff');
    expect(md).toContain('**4** added · **1** removed · **14** changed · 27 unchanged · ⚠️ **2** errors');
    expect(md).toContain('### Diagnostics');
    expect(md).toContain('Circular reference: semantic.color.surface.overlay → semantic.color.surface.scrim → semantic.color.surface.overlay');
    expect(md).toContain('| `color.blue.600` | `#2563eb` | `#4f46e5` | value changed; 4 dependents |');
    expect(md).toContain('⚠️ still referenced by `semantic.color.feedback.success`');
  });

  it('says so when nothing changed', () => {
    expect(toMarkdown(diffTokens(v1, v1))).toContain('No token changes.');
  });

  it('escapes pipes in values', () => {
    const md = toMarkdown(diffTokens({ a: { $value: 'x' } }, { a: { $value: 'a|b' } }));
    expect(md).toContain('`a\\|b`');
  });
});

describe('toCssVariables', () => {
  it('emits kebab-case custom properties and flattens composites', () => {
    const vars = toCssVariables(loadTokens(v1), { prefix: 'td' });
    expect(vars['--td-semantic-button-primary-background']).toBe('#2563eb');
    expect(vars['--td-semantic-typography-body-font-size']).toBe('16px');
  });
});
