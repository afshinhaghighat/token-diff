#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { diffTokens, impactOf } from './diff.js';
import { formatValue, toMarkdown, toText } from './format.js';
import { TokenParseError } from './parse.js';
import type { TokenFormat } from './types.js';

declare const __VERSION__: string;

const HELP = `token-diff — compare two design-token releases

Usage
  token-diff <old.json> <new.json> [options]

Options
  -f, --format <text|markdown|json>   Output format (default: text)
  -o, --out <file>                    Write the report to a file instead of stdout
  -t, --token <path>                  Show the impact of one token on its aliases
      --input-format <auto|dtcg|legacy>  Token dialect (default: auto)
      --fail-on-change                Exit 1 when any token was added, removed or changed
      --fail-on-error                 Exit 1 when a missing/circular reference is found
  -h, --help                          Show this help
  -v, --version                       Print the version

Exit codes
  0 success · 1 a --fail-on-* condition matched · 2 bad usage or unreadable input
`;

function main(argv: string[]): number {
  let args;
  try {
    args = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        format: { type: 'string', short: 'f', default: 'text' },
        out: { type: 'string', short: 'o' },
        token: { type: 'string', short: 't' },
        'input-format': { type: 'string', default: 'auto' },
        'fail-on-change': { type: 'boolean', default: false },
        'fail-on-error': { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h', default: false },
        version: { type: 'boolean', short: 'v', default: false },
      },
    });
  } catch (err) {
    process.stderr.write(`${(err as Error).message}\n\n${HELP}`);
    return 2;
  }
  const { values, positionals } = args;
  if (values.help) {
    process.stdout.write(HELP);
    return 0;
  }
  if (values.version) {
    process.stdout.write(`${__VERSION__}\n`);
    return 0;
  }
  if (positionals.length !== 2) {
    process.stderr.write(`Expected two token files.\n\n${HELP}`);
    return 2;
  }
  const format = values.format!;
  if (!['text', 'markdown', 'md', 'json'].includes(format)) {
    process.stderr.write(`Unknown --format "${format}". Use text, markdown or json.\n`);
    return 2;
  }
  const inputFormat = values['input-format'] as TokenFormat;
  if (!['auto', 'dtcg', 'legacy'].includes(inputFormat)) {
    process.stderr.write(`Unknown --input-format "${inputFormat}". Use auto, dtcg or legacy.\n`);
    return 2;
  }

  let report;
  try {
    const [oldText, newText] = positionals.map((p) => readFileSync(p, 'utf8')) as [string, string];
    report = diffTokens(oldText, newText, { format: inputFormat });
  } catch (err) {
    const msg = err instanceof TokenParseError ? err.message : `Cannot read input: ${(err as Error).message}`;
    process.stderr.write(`token-diff: ${msg}\n`);
    return 2;
  }

  let output: string;
  if (values.token) {
    const impact = impactOf(report, values.token);
    if (format === 'json') output = JSON.stringify(impact, null, 2);
    else {
      const lines = [`Impact of ${values.token}`];
      if (impact.change) {
        const c = impact.change;
        lines.push(`  ${c.kind}${c.impact ? ` (${c.impact})` : ''}: ${formatValue(c.old?.value)} → ${formatValue(c.new?.value)}`);
      } else lines.push('  unchanged');
      lines.push(`  ${impact.affected.length} affected alias${impact.affected.length === 1 ? '' : 'es'}`);
      for (const a of impact.affected) lines.push(`  ~ ${a.path}  ${formatValue(a.old?.value)} → ${formatValue(a.new?.value)}`);
      output = lines.join('\n');
    }
  } else if (format === 'json') output = JSON.stringify(report, null, 2);
  else if (format === 'markdown' || format === 'md') output = toMarkdown(report);
  else output = toText(report);

  if (values.out) writeFileSync(values.out, `${output}\n`);
  else process.stdout.write(`${output}\n`);

  if (values['fail-on-error'] && report.summary.errors > 0) return 1;
  if (values['fail-on-change'] && report.changes.length > 0) return 1;
  return 0;
}

process.exitCode = main(process.argv.slice(2));
