# Typography and hierarchy

## Starter scale
| Role | Size / line height | Weight |
| --- | --- | --- |
| Display | 48–64px / 1.05–1.15 | 600–750 |
| H1 | 36–48px / 1.15 | 600–700 |
| H2 | 28–36px / 1.2 | 600–700 |
| H3 | 20–24px / 1.3 | 600 |
| Body | 16–18px / 1.5–1.7 | 400–500 |
| Label | 14–16px / 1.4 | 500–600 |
| Caption | 12–14px / 1.5 | 400–500 |

These are starting values, not universal mandates. Use fluid sizes with minimum and maximum bounds and test real content.

## Pairing
- Technical product: system sans for interface, monospace only for identifiers and code.
- Editorial publication: serif headlines, readable sans or serif body.
- Luxury storefront: expressive serif display, restrained sans labels.
- Use one well-chosen variable family when it can serve all roles.

Keep typical long-form measures around 45–75 characters, allow natural line wrapping, avoid using all-caps for body copy, and reserve weight differences for meaning. Use tabular numerals for comparisons. Test zoom, long translations, text alternatives, and actual font metrics.

## Font rights and performance
Use licensed system fonts or verify the individual file license from Google Fonts or Fontshare. Keep notices for redistributed fonts. Preload only critical local files if appropriate; use font-display and fallback stacks to minimize layout shift.

## Copyable system typography starter

```css
:root {
  --font-body: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  --font-editorial: Georgia, "Times New Roman", serif;
  --font-code: ui-monospace, SFMono-Regular, Consolas, monospace;
  --type-body: 1rem;
  --type-title: clamp(2rem, 5vw, 3.5rem);
  --type-subtitle: clamp(1.5rem, 3vw, 2rem);
}
body { font-family: var(--font-body); font-size: var(--type-body); line-height: 1.6; }
h1 { font-size: var(--type-title); line-height: 1.12; }
h2 { font-size: var(--type-subtitle); line-height: 1.25; }
article > p { max-width: 68ch; }
code { font-family: var(--font-code); }
```

Choose the editorial family only when it supports the project's actual reading context.
