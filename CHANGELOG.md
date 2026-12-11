# Changelog

All notable changes to this project are recorded here, one entry per release. Versions follow [Semantic Versioning](https://semver.org): fixes are patch releases and new features are minor releases. While the version is 0.x, breaking changes bump the minor version and are marked **Breaking:**. How releases are made is described in [RELEASING.md](RELEASING.md).

## [0.1.1](https://github.com/afshinhaghighat/token-diff/releases/tag/v0.1.1) - 2026-12-11

### Fixes and improvements

- Demo: refreshed color palette and typography (graphite neutrals, diff green and red, token cyan, Inter headings). ([#6](https://github.com/afshinhaghighat/token-diff/pull/6))

## [0.1.0](https://github.com/afshinhaghighat/token-diff/releases/tag/v0.1.0) - 2026-12-03

### Added

- `diffTokens(old, new)` compares two token releases and classifies each change as
  `value`, `indirect` (changed through an alias), `reference` (alias re-pointed, same
  value), `type` or `unresolved`, with root `causes` and downstream `dependents`.
- `parseTokens`, `resolveTokens`, `loadTokens` and `getDependents` for W3C DTCG
  (`$value`) and legacy Style Dictionary (`value`) files, including `$type` inheritance,
  embedded references (`1px solid {color.border}`) and composite values.
- Targeted diagnostics for missing references, circular references (reported once,
  by their full loop path), invalid names and duplicates; valid tokens are still compared.
- `impactOf(report, path)` lists every alias a token change touched.
- `toMarkdown`, `toText` and `toCssVariables` formatters.
- `token-diff` CLI with text, Markdown and JSON output, `--token` impact view and
  `--fail-on-change` / `--fail-on-error` CI gates.
- Interactive demo on GitHub Pages: four guided scenarios, live JSON editing, alias
  graph, before/after previews (side by side or swipe), diagnostics, and Markdown, JSON,
  CSS-variable and CLI outputs, in light and dark themes.
- Example fixtures for a rebrand, broken aliases, a safe refactor and a Style Dictionary file.
- `type` changes now show the old and new `$type` in text and Markdown output.
