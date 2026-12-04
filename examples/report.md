## Design token diff

**4** added · **1** removed · **14** changed · 27 unchanged · ⚠️ **2** errors

Changed: 4 value changed, 8 changed via alias, 1 alias re-pointed, same value, 1 cannot resolve.

### Diagnostics

| Severity | File | Token | Problem |
| --- | --- | --- | --- |
| error | new | `semantic.color.surface.overlay` | Circular reference: semantic.color.surface.overlay → semantic.color.surface.scrim → semantic.color.surface.overlay |
| error | new | `semantic.color.feedback.success` | "semantic.color.feedback.success" references {color.green.600}, which does not exist. |

### Changed (14)

| Token | Old | New | Notes |
| --- | --- | --- | --- |
| `color.blue.600` | `#2563eb` | `#4f46e5` | value changed; 4 dependents |
| `color.gray.100` | `#f3f4f6` | `#e5e7eb` | value changed; 2 dependents |
| `dimension.radius.md` | `8px` | `10px` | value changed; 1 dependent |
| `font.size.heading` | `28px` | `32px` | value changed; 1 dependent |
| `semantic.button.primary.background` | `#2563eb` ← `{semantic.color.brand.primary}` | `#4f46e5` ← `{semantic.color.brand.primary}` | changed via alias (from `color.blue.600`) |
| `semantic.button.primary.radius` | `8px` ← `{dimension.radius.md}` | `10px` ← `{dimension.radius.md}` | changed via alias (from `dimension.radius.md`) |
| `semantic.button.secondary.border` | `1px solid #2563eb` ← `1px solid {semantic.color.brand.primary}` | `1px solid #4f46e5` ← `1px solid {semantic.color.brand.primary}` | changed via alias (from `color.blue.600`) |
| `semantic.button.secondary.text` | `#2563eb` ← `{semantic.color.brand.primary}` | `#4f46e5` ← `{semantic.color.brand.primary}` | changed via alias (from `color.blue.600`) |
| `semantic.color.border.default` | `#f3f4f6` ← `{color.gray.100}` | `#e5e7eb` ← `{color.gray.100}` | changed via alias (from `color.gray.100`) |
| `semantic.color.brand.primary` | `#2563eb` ← `{color.blue.600}` | `#4f46e5` ← `{color.blue.600}` | changed via alias (from `color.blue.600`); 3 dependents |
| `semantic.color.feedback.success` | `#16a34a` ← `{color.green.600}` | `(unresolved)` ← `{color.green.600}` | cannot resolve |
| `semantic.color.surface.sunken` | `#f3f4f6` ← `{color.gray.100}` | `#e5e7eb` ← `{color.gray.100}` | changed via alias (from `color.gray.100`) |
| `semantic.color.text.onBrand` | `#ffffff` ← `{color.white}` | `#ffffff` ← `{color.neutral.0}` | alias re-pointed, same value; 1 dependent |
| `semantic.typography.heading` | `{"fontFamily":"Inter, system-ui, sans-serif","fontSize":"28px","fontWeight":700,"lineHeight":1.2}` ← `{"fontFamily":"{font.family.sans}","fontSize":"{font.size.heading}","fontWeight":"{font.weight.bold}","lineHeight":1.2}` | `{"fontFamily":"Inter, system-ui, sans-serif","fontSize":"32px","fontWeight":700,"lineHeight":1.2}` ← `{"fontFamily":"{font.family.sans}","fontSize":"{font.size.heading}","fontWeight":"{font.weight.bold}","lineHeight":1.2}` | changed via alias (from `font.size.heading`) |

### Added (4)

| Token | Value |
| --- | --- |
| `color.blue.800` | `#1e40af` |
| `color.neutral.0` | `#ffffff` |
| `semantic.color.surface.overlay` | `(unresolved)` ← `{semantic.color.surface.scrim}` |
| `semantic.color.surface.scrim` | `(unresolved)` ← `{semantic.color.surface.overlay}` |

### Removed (1)

| Token | Last value | Notes |
| --- | --- | --- |
| `color.green.600` | `#16a34a` | ⚠️ still referenced by `semantic.color.feedback.success` |

