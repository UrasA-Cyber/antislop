---
name: antislop-review
description: Use source and browser findings to improve an existing interface.
---

# Review and repair UI

## Workflow
1. Inspect existing components and user journeys; capture baseline screenshots when possible.
2. Run `antislop scan .`. Start the app and run `antislop audit <local-url>` when available.
3. Separate accessibility/functional defects from subjective signals. Prioritize real user impact and preserve the brand.
4. Propose small edits, not wholesale visual rewrites. Use `antislop fix` only for its documented duplicate removal.
5. Re-run scan, browser checks and existing tests. Record exact changes, evidence and unresolved items.

Use anti-slop-review and implementation-qa prompts.
