// Runnable example of the typed API: `npm run build && node examples/api.mjs`
// In your own project: import { ... } from 'token-diff';
import { readFileSync } from 'node:fs';
import { diffTokens, impactOf, toMarkdown } from '../dist/index.js';

const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
const report = diffTokens(read('./tokens-v1.json'), read('./tokens-v2.json'));

console.log(report.summary);

// What did the base color change touch downstream?
const { change, affected } = impactOf(report, 'color.blue.600');
console.log(`\n${change.path}: ${change.old.value} → ${change.new.value}`);
for (const alias of affected) console.log(`  ${alias.path}: ${alias.old.value} → ${alias.new.value}`);

// Broken references are reported, never thrown.
for (const d of report.diagnostics) console.log(`\n[${d.side}] ${d.code}: ${d.message}`);

// Markdown for a PR comment or changelog.
console.log(`\n${toMarkdown(report).split('\n').slice(0, 4).join('\n')}\n…`);
