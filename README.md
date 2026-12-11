# token-diff

[![CI](https://github.com/afshinhaghighat/token-diff/actions/workflows/ci.yml/badge.svg)](https://github.com/afshinhaghighat/token-diff/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/afshinhaghighat/token-diff)](LICENSE)

**Compare two design-token releases and see what actually changed on screen.**

You changed one base color. Which buttons, borders and text styles did that touch?
Did someone delete a token that is still referenced? Did a refactor introduce an alias
loop? `token-diff` resolves every alias in both releases, tells you exactly which
semantic tokens changed and why, and reports broken references without hiding
anything else.

**[Live demo →](https://afshinhaghighat.github.io/token-diff/)** Try four guided scenarios
or drop in your own files, pick a changed token, follow its alias graph and see it rendered
before and after on sample buttons, surfaces and type styles.

[![token-diff demo landing page](docs/screenshot.png)](https://afshinhaghighat.github.io/token-diff/)

## What it's for

- **Design system maintainers**: review a token release before publishing it, and
  paste a readable change summary into release notes.
- **Pull request review**: post a Markdown diff of `tokens.json` as a PR comment or job
  summary, and fail CI on missing or circular aliases.
- **Tool builders**: a small, typed, dependency-free API for parsing, resolving and
  diffing DTCG and Style Dictionary token files.

## Features

- Reads **W3C DTCG** (`$value`, `$type` inheritance) and **legacy Style Dictionary**
  (`value`) JSON, auto-detected.
- Resolves whole-value, embedded (`1px solid {color.border}`) and composite
  (typography, shadow) aliases.
- Classifies every change: **edited**, **changed via alias** (with the root cause),
  **alias re-pointed with the same value**, **type changed**, or **unresolved**.
- Lists every downstream alias of a changed token, in both releases.
- Reports **missing** and **circular** references once, at their origin, with the full
  loop path, while every unrelated change is still compared.
- Text, **Markdown** and **JSON** output; CI-friendly exit codes.
- Zero runtime dependencies. ESM + CommonJS + TypeScript types. Node 18+ and browsers.

## Install

```sh
npm install --save-dev token-diff
```

> The first npm release is on its way. Until it is live, clone the repo and follow the
> [Quickstart](#quickstart), or try everything in the [live demo](https://afshinhaghighat.github.io/token-diff/).

Or run it without installing:

```sh
npx token-diff old.json new.json
```

## Quickstart

The repository ships example releases in [`examples/`](examples) (the main pair is
`tokens-v1.json`/`tokens-v2.json`; `broken-*`, `refactor-*` and `legacy-*` power the demo's
other scenarios). In v2 the base
`color.blue.600` changed, `color.green.600` was removed while still referenced, and two
new surface tokens point at each other.

```sh
git clone https://github.com/afshinhaghighat/token-diff.git
cd token-diff
npm install
npm run build
npx token-diff examples/tokens-v1.json examples/tokens-v2.json
```

Expected output:

```text
~ color.blue.600  #2563eb → #4f46e5  [value]
+ color.blue.800  #1e40af
~ color.gray.100  #f3f4f6 → #e5e7eb  [value]
- color.green.600  #16a34a
+ color.neutral.0  #ffffff
~ dimension.radius.md  8px → 10px  [value]
~ font.size.heading  28px → 32px  [value]
~ semantic.button.primary.background  #2563eb → #4f46e5  [indirect]  (via color.blue.600)
~ semantic.button.primary.radius  8px → 10px  [indirect]  (via dimension.radius.md)
~ semantic.button.secondary.border  1px solid #2563eb → 1px solid #4f46e5  [indirect]  (via color.blue.600)
~ semantic.button.secondary.text  #2563eb → #4f46e5  [indirect]  (via color.blue.600)
~ semantic.color.border.default  #f3f4f6 → #e5e7eb  [indirect]  (via color.gray.100)
~ semantic.color.brand.primary  #2563eb → #4f46e5  [indirect]  (via color.blue.600)
~ semantic.color.feedback.success  #16a34a → {color.green.600}  [unresolved]
+ semantic.color.surface.overlay  {semantic.color.surface.scrim}
+ semantic.color.surface.scrim  {semantic.color.surface.overlay}
~ semantic.color.surface.sunken  #f3f4f6 → #e5e7eb  [indirect]  (via color.gray.100)
~ semantic.color.text.onBrand  {color.white} → {color.neutral.0}  [reference]
~ semantic.typography.heading  {"fontFamily":"Inter, system-ui, sans-serif","fontSize":"28px","fontWeight":700,"lineHeight":1.2} → {"fontFamily":"Inter, system-ui, sans-serif","fontSize":"32px","fontWeight":700,"lineHeight":1.2}  [indirect]  (via font.size.heading)
! new error circular-reference: Circular reference: semantic.color.surface.overlay → semantic.color.surface.scrim → semantic.color.surface.overlay
! new error missing-reference: "semantic.color.feedback.success" references {color.green.600}, which does not exist.

4 added, 1 removed, 14 changed, 27 unchanged, 2 errors
```

Zoom in on one token:

```sh
npx token-diff examples/tokens-v1.json examples/tokens-v2.json --token color.blue.600
```

```text
Impact of color.blue.600
  changed (value): #2563eb → #4f46e5
  4 affected aliases
  ~ semantic.button.primary.background  #2563eb → #4f46e5
  ~ semantic.button.secondary.border  1px solid #2563eb → 1px solid #4f46e5
  ~ semantic.button.secondary.text  #2563eb → #4f46e5
  ~ semantic.color.brand.primary  #2563eb → #4f46e5
```

Get Markdown for a PR or changelog (see the [sample report](examples/report.md)):

```sh
npx token-diff examples/tokens-v1.json examples/tokens-v2.json --format markdown --out token-diff.md
```

## CLI

```text
token-diff <old.json> <new.json> [options]

-f, --format <text|markdown|json>     Output format (default: text)
-o, --out <file>                      Write the report to a file instead of stdout
-t, --token <path>                    Show the impact of one token on its aliases
    --input-format <auto|dtcg|legacy> Token dialect (default: auto)
    --fail-on-change                  Exit 1 when any token was added, removed or changed
    --fail-on-error                   Exit 1 when a missing/circular reference is found
```

Exit codes: `0` success, `1` a `--fail-on-*` condition matched, `2` bad usage or
unreadable input. More recipes, including a GitHub Actions step, are in the
[reference](docs/reference.md#cli).

## API

```ts
import { diffTokens, impactOf, toMarkdown } from 'token-diff';

const report = diffTokens(oldJson, newJson); // strings, parsed objects, or loadTokens() sets

report.summary;
// { added: 4, removed: 1, changed: 14, unchanged: 27,
//   byImpact: { value: 4, indirect: 8, reference: 1, type: 0, unresolved: 1 }, errors: 2, warnings: 0 }

const { change, affected } = impactOf(report, 'color.blue.600');
change?.new?.value;                    // '#4f46e5'
affected.map((c) => c.path);           // ['semantic.button.primary.background', …]

report.diagnostics[0];
// { code: 'circular-reference', side: 'new', path: 'semantic.color.surface.overlay',
//   cycle: ['semantic.color.surface.overlay', 'semantic.color.surface.scrim', 'semantic.color.surface.overlay'], … }

const markdown = toMarkdown(report);
```

A runnable version is in [`examples/api.mjs`](examples/api.mjs)
(`npm run build && node examples/api.mjs`). Other exports: `loadTokens`,
`parseTokens`, `resolveTokens`, `getDependents`, `toText`, `toCssVariables` and all
types. See the [API reference](docs/reference.md#api).

## How it works

1. **Parse.** Each file is flattened into normalized dot paths (`color.blue.600`).
   `$type` is inherited from groups. Invalid names and duplicates become diagnostics.
2. **Resolve.** References are followed through a memoized depth-first walk of the
   alias graph. Missing targets and loops are detected during the walk, reported once
   at their origin, and only the tokens that depend on them are marked unresolved.
3. **Diff.** For every path, raw and resolved values are compared separately. That is
   what separates "someone edited this token" from "this token changed because its
   alias changed" and from "this alias was re-pointed but looks the same".
4. **Explain.** Indirect changes get their root `causes` by walking upstream; every
   change gets its downstream `dependents`.

Full details, including the report schema and alias rules, are in
**[docs/reference.md](docs/reference.md)**.

## Demo

[afshinhaghighat.github.io/token-diff](https://afshinhaghighat.github.io/token-diff/)
runs the same library in the browser, and your files never leave your machine. It shows
every capability:

- **Four guided scenarios** built from the files in [`examples/`](examples): a rebrand
  (base color change), broken aliases (self-reference, three-token loop, typo), a safe
  refactor (re-pointed aliases and a `$type` change with no visual change) and a legacy
  Style Dictionary file. Or drop in your own JSON, or edit it in place and watch the
  result update live.
- **Change list** with filters by impact, and a stacked impact bar.
- **Token detail**: old and new chips, raw values, root causes, and an alias graph of
  what the token is built from and everything that uses it.
- **Visual impact**: before/after sample UI, side by side or with a swipe slider, with
  affected elements outlined.
- **Diagnostics** pinned to their paths, with every loop member clickable.
- **Outputs**: rendered Markdown, the JSON report, a CSS-variable diff and a CLI
  builder that shows the exact output and exit code. Light and dark themes.

[![The demo's workbench: change list, a selected base color, its alias graph and diagnostics](docs/playground.png)](https://afshinhaghighat.github.io/token-diff/#playground)

Run it locally:

```sh
npm install
npm run demo:dev
```

## Reproducing the acceptance checks

| Check | How |
| --- | --- |
| Changing a base color shows the affected aliases with old and new previews | Open the demo; `color.blue.600` is selected and lists 4 affected aliases with swatches; the Before/After UI highlights them. CLI: `--token color.blue.600`. Test: `test/diff.test.ts` |
| A circular reference is identified by its path while unrelated changes stay visible | The demo's Diagnostics panel shows `semantic.color.surface.overlay → semantic.color.surface.scrim → semantic.color.surface.overlay` while `color.gray.100` and friends are still listed. Test: `test/diff.test.ts` |
| Quickstart works from a clean checkout | Run the Quickstart above and compare with the expected output; `npm run smoke` installs the packed tarball into a clean project and checks ESM, CJS, types and the CLI |

## Development

```sh
npm install
npm test           # builds, then runs the Vitest suite (library + CLI)
npm run typecheck  # library and demo
npm run smoke      # install smoke test in a clean consumer (run after build)
npm run demo:dev   # demo at http://localhost:5173/token-diff/
```

Releases: bump `version`, update [CHANGELOG.md](CHANGELOG.md), tag `vX.Y.Z` and
publish a GitHub release; the publish workflow runs the checks and publishes to npm.

## Known limitations

JSON input only; values are compared as JSON (no color or unit normalization); DTCG
`$extends` and JSON-pointer `$ref` aliases are not interpreted yet. See the
[full list](docs/reference.md#known-limitations).

## Changelog and versions

Every merged change is logged in [CHANGELOG.md](CHANGELOG.md), and each version is tagged with a [GitHub release](https://github.com/afshinhaghighat/token-diff/releases). Fixes are patch releases and new features are minor releases; while the version is 0.x, a breaking change is a minor release marked **Breaking:** in the changelog. Each pull request adds a changeset (`npx changeset`); see [RELEASING.md](RELEASING.md).

## License

[MIT](LICENSE) © [Afshin Haghighatnia](https://afshin.dev)
