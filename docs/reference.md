# token-diff reference

This page covers everything the [README](../README.md) skips: supported input
formats, alias rules, the report schema, the CLI and the full API.

- [Input formats](#input-formats)
- [Alias rules](#alias-rules)
- [How a diff is computed](#how-a-diff-is-computed)
- [Report schema](#report-schema)
- [Diagnostics](#diagnostics)
- [CLI](#cli)
- [API](#api)
- [Known limitations](#known-limitations)

## Input formats

token-diff reads JSON token files in two dialects. The dialect is detected per
file: if any object anywhere has a `$value` key the file is **DTCG**, otherwise it
is **legacy**. Force one with `--input-format dtcg|legacy` or `{ format }`.

### W3C Design Tokens Community Group (DTCG)

```json
{
  "color": {
    "$type": "color",
    "blue": { "600": { "$value": "#2563eb", "$description": "Brand blue" } }
  },
  "semantic": {
    "brand": { "$value": "{color.blue.600}", "$type": "color" }
  }
}
```

- A **token** is any object with a `$value`. Everything else is a **group**.
- Keys starting with `$` (`$type`, `$description`, `$extensions`…) are metadata,
  never children.
- `$type` is inherited from the nearest group that sets it, as in the DTCG spec.
- `$value` may be any JSON: strings, numbers, arrays or composite objects
  (typography, shadow, border…).

### Legacy / Style Dictionary

```json
{
  "color": {
    "base": { "value": "#ffffff", "type": "color", "comment": "ignored" },
    "bg": { "value": "{color.base.value}" }
  }
}
```

- A token is any object with a `value`. `type` and `description` are read; other
  keys such as `comment` or `attributes` are ignored.
- `type` is not inherited (Style Dictionary does not define inheritance).

### Path normalization

Token paths are the group keys joined with `.`. Each segment is trimmed. A name
that is empty or contains `.`, `{` or `}` cannot be referenced unambiguously, so it
is skipped with an `invalid-token` diagnostic. Two keys that normalize to the same
path (`"a"` and `" a "`) produce a `duplicate-token` diagnostic; the first wins.

## Alias rules

| Raw value | Resolved value |
| --- | --- |
| `"{color.blue.600}"` | The referenced token's resolved value, **keeping its JSON type** (number, object…) |
| `"1px solid {color.border}"` | A string with each reference replaced by the referenced value (objects are JSON-encoded) |
| `{ "fontSize": "{size.body}" }` | Composite values are resolved member by member |
| `["{a}", "{b}"]` | Arrays are resolved item by item |
| `"{color.base.value}"` | A trailing `.value` / `.$value` is dropped, so Style Dictionary references work |

References are resolved recursively. Resolution is memoized, so very large files
with deep chains stay linear.

- **Missing reference:** the token that wrote `{ghost}` gets a `missing-reference`
  diagnostic. It and every token that depends on it get `status: "error"`,
  `value: undefined` and a `blockedBy` list (`["{ghost}"]`).
- **Circular reference:** a loop is reported once as a `circular-reference`
  diagnostic with the full loop path, rotated so the alphabetically first token
  starts it (`a → b → c → a`). Members of the loop and their dependents are blocked;
  their `blockedBy` lists the loop members.
- Every other token resolves normally. A broken alias never hides an unrelated change.

## How a diff is computed

1. Both files are parsed and resolved independently (`loadTokens`).
2. For every path in either file:
   - only in new → `added`; only in old → `removed`
   - in both → compare the raw value, resolved value, `$type` and status:

| Raw changed? | Resolved changed? | Impact |
| --- | --- | --- |
| yes | yes | `value` — the token itself was edited |
| no | yes | `indirect` — something upstream changed it |
| yes | no | `reference` — re-pointed to another alias with the same value; no visual change |
| no | no, but `$type` changed | `type` |
| either side unresolved | | `unresolved` — raw values, status and blockers are compared instead |

3. For every `indirect` change, `causes` lists the nearest **edited** upstream
   tokens (added, removed, `value`, `reference`, `type` or `unresolved` changes),
   found by walking the new release's alias graph.
4. Every change carries `dependents`: all tokens that alias it, directly or
   transitively, in either release. A removed token with dependents is a breaking
   change; the Markdown report flags it.

## Report schema

`diffTokens` returns, and `--format json` prints, a `DiffReport`:

```ts
interface DiffReport {
  schemaVersion: 1;
  summary: {
    added: number;
    removed: number;
    changed: number;
    unchanged: number;
    byImpact: { value: number; indirect: number; reference: number; type: number; unresolved: number };
    errors: number;   // diagnostics with severity "error"
    warnings: number;
  };
  changes: TokenChange[];   // sorted by path
  diagnostics: Diagnostic[];
  tokenCount: { old: number; new: number };
}

interface TokenChange {
  path: string;                       // "semantic.color.brand.primary"
  kind: 'added' | 'removed' | 'changed';
  impact?: 'value' | 'indirect' | 'reference' | 'type' | 'unresolved'; // kind === 'changed' only
  type?: string;                      // $type, new side preferred
  old?: TokenSnapshot;                // absent for added
  new?: TokenSnapshot;                // absent for removed
  causes: string[];                   // edited upstream tokens (indirect only)
  dependents: string[];               // every alias of this token, either release
}

interface TokenSnapshot {
  raw: JsonValue;                     // as written, may contain {references}
  value: JsonValue | undefined;       // resolved; undefined when status is "error"
  type?: string;
  status: 'ok' | 'error';
}

interface Diagnostic {
  code: 'invalid-document' | 'invalid-token' | 'duplicate-token' | 'missing-reference' | 'circular-reference';
  severity: 'error' | 'warning';
  path: string;
  message: string;
  reference?: string;                 // missing-reference
  cycle?: string[];                   // circular-reference, first path repeated at the end
  side?: 'old' | 'new';
}
```

`schemaVersion` is bumped only on breaking changes to this shape.

Sample outputs for the bundled example: [Markdown](../examples/report.md) ·
run `npx token-diff examples/tokens-v1.json examples/tokens-v2.json -f json` for JSON.

## Diagnostics

| Code | Severity | When |
| --- | --- | --- |
| `invalid-document` | error | The root is not a JSON object |
| `invalid-token` | error | A name is empty or contains `.`, `{`, `}` |
| `invalid-token` | warning | A non-object value sits where a token or group was expected |
| `duplicate-token` | error | Two keys normalize to the same path |
| `missing-reference` | error | A `{reference}` points at a path that does not exist |
| `circular-reference` | error | Tokens reference each other in a loop (including self-references) |

Input that is not JSON at all throws `TokenParseError` (CLI exit code 2). Nothing
else throws.

## CLI

```text
token-diff <old.json> <new.json> [options]

-f, --format <text|markdown|json>     Output format (default: text)
-o, --out <file>                      Write the report to a file instead of stdout
-t, --token <path>                    Show the impact of one token on its aliases
    --input-format <auto|dtcg|legacy> Token dialect (default: auto)
    --fail-on-change                  Exit 1 when any token was added, removed or changed
    --fail-on-error                   Exit 1 when a missing/circular reference is found
-h, --help / -v, --version
```

Exit codes: `0` success · `1` a `--fail-on-*` condition matched · `2` bad usage or
unreadable input.

### Examples

```sh
# Human-readable diff
npx token-diff tokens@1.4.json tokens@1.5.json

# Markdown for a pull request comment or release notes
npx token-diff old.json new.json --format markdown --out token-diff.md

# Machine-readable report for your own tooling
npx token-diff old.json new.json --format json > report.json

# What did changing one base color affect?
npx token-diff old.json new.json --token color.blue.600

# CI gate: fail the build on broken aliases
npx token-diff "$BASE/tokens.json" tokens.json --fail-on-error

# Compare against the last commit
git show HEAD~1:tokens.json > /tmp/old.json && npx token-diff /tmp/old.json tokens.json
```

### GitHub Actions: comment on token changes

```yaml
- run: git show origin/${{ github.base_ref }}:tokens/tokens.json > /tmp/base.json
- run: npx token-diff /tmp/base.json tokens/tokens.json -f markdown -o token-diff.md --fail-on-error
- run: cat token-diff.md >> "$GITHUB_STEP_SUMMARY"
```

## API

All functions are pure and synchronous. The package ships ESM, CommonJS and
TypeScript declarations.

| Function | Returns | Purpose |
| --- | --- | --- |
| `diffTokens(old, new, options?)` | `DiffReport` | Compare two releases. Inputs: JSON string, parsed object or a `TokenSet` |
| `impactOf(report, path)` | `{ change?, affected[] }` | The change to one token and every changed alias downstream of it |
| `loadTokens(input, options?)` | `TokenSet` | Parse and resolve one file |
| `parseTokens(input, options?)` | `ParseResult` | Flatten without resolving |
| `resolveTokens(parsed)` | `TokenSet` | Resolve a `ParseResult` |
| `getDependents(set, path, { transitive? })` | `string[]` | Tokens that alias `path` (transitive by default) |
| `toMarkdown(report, { title? })` | `string` | GitHub-flavored Markdown summary |
| `toText(report)` | `string` | The CLI's plain-text format |
| `toCssVariables(set, { prefix? })` | `Record<string, string>` | `--semantic-color-brand-primary: #4f46e5`; composites are flattened |
| `normalizePath`, `extractReferences`, `jsonEqual`, `formatValue` | | Small helpers used by the above |

`options.format` is `'auto' | 'dtcg' | 'legacy'` (default `'auto'`).

```ts
import { loadTokens, getDependents, toCssVariables } from 'token-diff';

const tokens = loadTokens(json);
tokens.tokens.get('semantic.color.brand.primary')?.value; // '#2563eb'
getDependents(tokens, 'color.blue.600');                    // ['semantic.button.primary.background', …]
toCssVariables(tokens, { prefix: 'ds' });                   // { '--ds-color-blue-600': '#2563eb', … }
```

## Known limitations

- Only JSON input. YAML, JSON5 and multi-file token sets need to be merged into one
  JSON object first (Style Dictionary's `--output-references false` build or a small
  merge script works).
- DTCG `$extends`/group inheritance beyond `$type`, and the newer `$ref` JSON-pointer
  alias syntax, are not interpreted yet; such values are compared as raw JSON.
- Values are compared as JSON, not perceptually: `#FFF` and `#ffffff` count as a
  change, and `16px` vs `1rem` is not normalized.
- The demo's sample UI maps tokens to buttons, surfaces and type styles by common
  path suffixes (`button.primary.background`, `surface.raised`, `typography.body`…).
  Tokens with other names still appear in the change list with their own previews.
