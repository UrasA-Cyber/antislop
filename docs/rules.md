# Rule reference

All findings are observable signals. A warning is not evidence that an AI produced the interface.

| Rule | Default | Threshold | Source | Browser |
| --- | --- | --- | --- | --- |
| `color/neon` | warn | 0.9 HSL saturation | Literal RGB/hex colors, bright and mid-light; one finding per declaration listing every vivid color | Resolved foreground/background RGB |
| `color/palette` | warn | >12 colors | Distinct literal colors per CSS file | Distinct sampled text/background colors |
| `effect/gradient` | warn | >3 | Total per file; stacked gradients also warned | Elements with gradient backgrounds |
| `effect/glow` | warn | ≥18 px | Unoffset box/text-shadow blur | Computed box-shadow blur |
| `shape/radius` | info | ≥24 px, <100 px | Single pixel radius | Top-left corner of rendered element |
| `motion/infinite` | warn | — | Infinite declaration outside a no-preference media guard | Infinite animation persists with reduced motion |
| `type/families` | warn | >3 stacks | Different font-family values per file | Distinct font stacks on text |
| `layout/spacing` | info | >10 | Distinct positive pixel spacing values | — |
| `a11y/contrast` | error | WCAG AA | Explicit same-rule foreground/background pairs below 3:1 | Flat opaque colors; 4.5:1 normal, 3:1 large text |
| `a11y/overflow` | error | >2 px | — | Document horizontal overflow |
| `css/duplicate` | info | — | Adjacent declarations with same property/value/important | — |
| `jsx/utility-effects` | warn | ≥3 classes | Common decorative utilities in static JSX class strings | — |
| `a11y/axe` | error | — | — | axe-core WCAG-tagged violations, excluding color contrast |
| `a11y/image-alt` | warn | — | Native JSX/HTML img missing explicit alt | — |
| `a11y/empty-control` | warn | — | Statically empty button/link with no explicit name signal | — |
| `a11y/focus-outline` | warn | — | Focus rule removes outline without same-rule replacement signal | — |
| `a11y/positive-tabindex` | warn | — | Literal positive tabindex on native JSX/HTML | — |
| `type/tiny-text` | info | <11px | Literal font-size | Computed direct text size |
| `layout/fixed-width` | info | >600px | Fixed width without responsive max-width in same rule | — |
| `effect/blur` | info | ≥16px | Literal backdrop blur | — |
| `a11y/viewport-zoom` | warn | — | Explicit viewport zoom restriction | — |
| `a11y/document-lang` | warn | — | Explicit HTML root missing nonempty lang | — |
| `parser/error` | error | — | Invalid or unreadable supported source | — |

A CSS file's aggregate warning does not imply every declaration is wrong. A color warning is a saturation signal, not an assessment of the brand. A single deliberate gradient or a bright accent can be excellent design.

## Coverage boundaries

- Plain CSS, HTML/HTM, JS/JSX and TS/TSX; HTML also checks literal inline styles and style blocks (no HTML fixer); CSS-in-JS support is limited to literal string values of JSX `style` objects.
- Static utility classes are inspected structurally, not compiled or evaluated. Dynamic classes, CSS variable resolution, theme variants, SCSS/Less, Vue/Svelte templates and dynamic inline declarations are not resolved by source scan; audit rendered pages instead.
- Contrast source checks do not resolve the cascade. The browser checks direct text against nearest opaque flat backgrounds, skipping potentially uncertain opacity, filters and background images rather than pretending to measure them. Overlapping elements, canvas, video, pseudo-elements, shadow DOM and iframes are not modeled.
- Browser audit measures the DOM snapshot after DOMContentLoaded and a bounded font wait. It does not exercise every interaction or route. Maximum 5,000 elements per viewport; unsupported contrast is reported under skipped.
- Text contrast math follows the [WCAG relative luminance formula](https://www.w3.org/TR/WCAG22/#dfn-relative-luminance). This is not a full accessibility audit or conformance certificate.
- No AI detector, aesthetic score, screenshot-based analysis, external model API or guarantee of originality.
- New static hints do not resolve dynamic JSX spreads or CSS cascade and do not establish violations by themselves. Small type is an advisory, not a WCAG minimum font size. axe-core runs selected WCAG-tagged checks in the actual browser, excludes contrast because AntiSlop checks it separately, and reports at most 100 nodes per rule/viewport. Manual keyboard and assistive-technology testing remain necessary.
