# Contributing

AntiSlop welcomes small, reproducible contributions. Open an issue before a large change.

1. Fork and clone the repository.
2. Install Node.js 20.19+ and run `npm ci`.
3. Run `npx playwright install chromium`.
4. Run `npm test`.
5. Add a test that fails before the change and passes afterward.
6. Submit a focused pull request.

## Rule checklist

- Name a measurable signal, not a style preference presented as universal truth.
- Include counterexamples and test both positive and negative cases.
- Keep results deterministic and report real source locations or DOM selectors.
- Add metadata in `src/types.ts`; support disabling the rule and configurable thresholds when appropriate.
- Update `antislop.schema.json`, `docs/rules.md` and tests.
- Do not add a fixer unless preservation of semantics is demonstrable. Always distinguish suggestions from edits.

Keep discussion technical and respectful. Contributions are licensed under MIT.

## Library contributions

Write focused, actionable English prompts and guides. Use original assets or links with item-level rights; do not bundle third-party assets without compatible permission. Add a unique ID and metadata to `library/catalog.json`, add or update tests and run `npm run library:build`. For visual studies, update the original page generator and regenerate screenshots. Keep facts separate from illustrative sample content.
