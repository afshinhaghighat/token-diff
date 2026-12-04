import type { DiffReport, JsonValue, TokenChange, TokenSet } from './types.js';

/** Compact single-line rendering of a token value. */
export function formatValue(value: JsonValue | undefined): string {
  if (value === undefined) return '(unresolved)';
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
}

const IMPACT_LABEL: Record<string, string> = {
  value: 'value changed',
  indirect: 'changed via alias',
  reference: 'alias re-pointed, same value',
  type: 'type changed',
  unresolved: 'cannot resolve',
};

function cell(text: string): string {
  return text.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function code(text: string): string {
  return text ? `\`${cell(text).replace(/`/g, "'")}\`` : '';
}

function shown(snapshot: TokenChange['old']): string {
  if (!snapshot) return '';
  const raw = formatValue(snapshot.raw);
  const value = formatValue(snapshot.value);
  return raw === value ? code(value) : `${code(value)} ← ${code(raw)}`;
}

/** Render a diff report as GitHub-flavored Markdown (for PR comments, changelogs, CI summaries). */
export function toMarkdown(report: DiffReport, options: { title?: string } = {}): string {
  const { summary } = report;
  const lines: string[] = [`## ${options.title ?? 'Design token diff'}`, ''];
  lines.push(
    `**${summary.added}** added · **${summary.removed}** removed · **${summary.changed}** changed · ${summary.unchanged} unchanged` +
      (summary.errors ? ` · ⚠️ **${summary.errors}** error${summary.errors === 1 ? '' : 's'}` : ''),
    '',
  );
  if (summary.changed) {
    const parts = Object.entries(summary.byImpact)
      .filter(([, n]) => n > 0)
      .map(([k, n]) => `${n} ${IMPACT_LABEL[k]}`);
    lines.push(`Changed: ${parts.join(', ')}.`, '');
  }

  if (report.diagnostics.length) {
    lines.push('### Diagnostics', '', '| Severity | File | Token | Problem |', '| --- | --- | --- | --- |');
    for (const d of report.diagnostics) {
      lines.push(`| ${d.severity} | ${d.side ?? ''} | ${code(d.path)} | ${cell(d.message)} |`);
    }
    lines.push('');
  }

  const section = (title: string, items: TokenChange[], render: (c: TokenChange) => string, header: string) => {
    if (!items.length) return;
    lines.push(`### ${title} (${items.length})`, '', header, header.replace(/[^|]+/g, ' --- '));
    items.forEach((c) => lines.push(render(c)));
    lines.push('');
  };

  const changed = report.changes.filter((c) => c.kind === 'changed');
  section(
    'Changed',
    changed,
    (c) => {
      const note =
        IMPACT_LABEL[c.impact!]! +
        (c.impact === 'type' ? ` (\`${c.old?.type ?? 'none'}\` → \`${c.new?.type ?? 'none'}\`)` : '') +
        (c.causes.length ? ` (from ${c.causes.map(code).join(', ')})` : '') +
        (c.dependents.length ? `; ${c.dependents.length} dependent${c.dependents.length === 1 ? '' : 's'}` : '');
      return `| ${code(c.path)} | ${shown(c.old)} | ${shown(c.new)} | ${note} |`;
    },
    '| Token | Old | New | Notes |',
  );
  section('Added', report.changes.filter((c) => c.kind === 'added'), (c) => `| ${code(c.path)} | ${shown(c.new)} |`, '| Token | Value |');
  section('Removed', report.changes.filter((c) => c.kind === 'removed'), (c) => {
    const note = c.dependents.length ? `⚠️ still referenced by ${c.dependents.map(code).join(', ')}` : '';
    return `| ${code(c.path)} | ${shown(c.old)} | ${note} |`;
  }, '| Token | Last value | Notes |');

  if (!report.changes.length && !report.diagnostics.length) lines.push('No token changes.', '');
  return lines.join('\n');
}

/** Plain-text rendering used by the CLI. */
export function toText(report: DiffReport): string {
  const out: string[] = [];
  for (const c of report.changes) {
    if (c.kind === 'added') out.push(`+ ${c.path}  ${formatValue(c.new!.value ?? c.new!.raw)}`);
    else if (c.kind === 'removed') out.push(`- ${c.path}  ${formatValue(c.old!.value ?? c.old!.raw)}`);
    else {
      const via = c.causes.length ? `  (via ${c.causes.join(', ')})` : '';
      const pick = (s: NonNullable<TokenChange['old']>) => formatValue(c.impact === 'reference' ? s.raw : (s.value ?? s.raw));
      const detail =
        c.impact === 'type' ? `$type ${c.old!.type ?? '(none)'} → ${c.new!.type ?? '(none)'}` : `${pick(c.old!)} → ${pick(c.new!)}`;
      out.push(`~ ${c.path}  ${detail}  [${c.impact}]${via}`);
    }
  }
  for (const d of report.diagnostics) out.push(`! ${d.side ?? ''} ${d.severity} ${d.code}: ${d.message}`);
  const s = report.summary;
  out.push('', `${s.added} added, ${s.removed} removed, ${s.changed} changed, ${s.unchanged} unchanged, ${s.errors} errors`);
  return out.join('\n');
}

/**
 * CSS custom properties for every resolved token with a primitive value.
 * Object values (typography, shadows…) are flattened: `typography.body` → `--typography-body-font-size`.
 */
export function toCssVariables(set: TokenSet, options: { prefix?: string } = {}): Record<string, string> {
  const vars: Record<string, string> = {};
  const name = (parts: string[]) =>
    `--${options.prefix ? `${options.prefix}-` : ''}${parts
      .join('-')
      .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
      .replace(/[^a-zA-Z0-9-_]/g, '-')
      .toLowerCase()}`;
  const emit = (parts: string[], value: JsonValue) => {
    if (typeof value === 'string' || typeof value === 'number') vars[name(parts)] = String(value);
    else if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [k, v] of Object.entries(value)) emit([...parts, k], v);
    }
  };
  for (const t of set.tokens.values()) if (t.status === 'ok' && t.value !== undefined) emit(t.path.split('.'), t.value);
  return vars;
}
