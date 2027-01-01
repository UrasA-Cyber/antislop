# Color palettes and contrast

## Example palettes
Each example is a starting point; only deploy actual text/background pairs after checking contrast.

| Direction | Background | Surface | Ink | Accent |
| --- | --- | --- | --- | --- |
| Editorial | #F8F5EF | #FFFFFF | #20211F | #A63732 |
| Technical dark | #13181C | #202A30 | #F2F5F7 | #83C9AE |
| Calm SaaS | #F4F6F8 | #FFFFFF | #17212D | #245C86 |
| Retail | #F3EFE9 | #FFFFFF | #2A211E | #80523A |
| Swiss-inspired | #F7F7F5 | #FFFFFF | #191919 | #C52F24 |

Set tokens for background, surface, text, muted text, border, action, action text, focus, error, success and warning. Use an accent with intent, not a rainbow of arbitrary values. Validate text pair contrast, including disabled and hover/focus states where relevant. WCAG AA requires 4.5:1 for normal text and 3:1 for large text (with specified exceptions). Use labels and symbols as well as color for status.

Useful checker: https://webaim.org/resources/contrastchecker/ . Standard: https://www.w3.org/TR/WCAG22/#contrast-minimum . AntiSlop's computed contrast check is intentionally limited and not a full accessibility certification.

## Copyable token starter (calm SaaS)

These are illustrative role values, not a universal design. Change them to match the approved brand and validate actual foreground/background pairs.

```css
:root {
  --color-bg: #f4f6f8;
  --color-surface: #ffffff;
  --color-text: #17212d;
  --color-muted: #566474;
  --color-border: #dce3e8;
  --color-accent: #245c86;
  --color-on-accent: #ffffff;
  --color-focus: #245c86;
  --color-success: #315d46;
  --color-error: #a63732;
}
.button-primary {
  color: var(--color-on-accent);
  background: var(--color-accent);
}
.button-primary:focus-visible {
  outline: 3px solid var(--color-focus);
  outline-offset: 4px;
}
```
