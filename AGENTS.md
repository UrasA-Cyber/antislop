# AntiSlop agent instructions

This file is intended for AI coding agents working on this repository or a project that deliberately adopts these guidelines. Read the user's brief and local project instructions first.

## Design and implementation

- Understand the audience, primary user task and existing implementation before editing. Preserve working routes, business logic, data and API contracts.
- Design an original identity; use meaningful typography, color, spacing, composition and imagery. Avoid generic decorative clutter, but do not forbid any effect that has a deliberate purpose.
- Use original or authorized visual assets; maintain source/license notes. Do not reproduce proprietary interfaces or invent logos, testimonials, prices, statistics, clients or capabilities.
- Prefer semantic HTML, keyboard interaction, visible focus, contextual contrast, reduced motion and responsive layouts. Distinguish working integrations from placeholders.
- Test real interactions: main journey, error/loading/empty states, responsive widths and build/test commands. Report what is unverified.

## Use the library

- Start with `antislop prompt anti-slop-master`.
- Discover prompts with `antislop prompts [query]` and supporting assets/guides with `antislop resources [query]`.
- For a reusable task workflow, read a relevant `skills/*/SKILL.md` or use `antislop resource antislop-review`.
- Use `antislop compose` for a concrete brief; use `antislop tokens` and `antislop contrast` for practical starter values and actual contrast. Run `antislop scan .` and, if a local site is available, `antislop audit http://localhost:3000`. Treat visual warnings as contextual signals, not proof of bad design.
- Use `antislop fix` only for its documented duplicate CSS removal. No automatic subjective redesign.

## Contributing to AntiSlop

Keep the original deterministic rule engine and CLI contracts stable. Add tests for new behavior. Update the catalog manifest and generated library when adding content. Run `npm run library:build`, `npm run format:check` and `npm test` before submitting a change. No API keys, telemetry, paywall or fabricated scores.
