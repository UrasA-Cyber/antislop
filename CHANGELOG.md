# Changelog

## 0.3.2

- `color/neon` now reports a single finding per declaration and lists every vivid color stop it contains, replacing duplicated findings with identical messages on stacked gradients.
- Test suite: added `vitest.config.ts` with a 20 s timeout so CLI/MCP subprocess tests no longer flake under load; the symlink test now probes symlink support and skips instead of failing with EPERM on Windows without Developer Mode or elevation.
- Regenerated the sample report and fixture results for the corrected finding counts (noisy fixture: 1 error / 13 warnings / 5 notes).

## 0.3.1

- Replaced geometric illustration placeholders in Swiss, editorial and retail visual studies with original AI-generated photorealistic imagery.
- Added offline image assets, provenance, accessible alt text and updated desktop reference screenshots.
- Preserved the full v0.3.0 toolset and library.

## 0.3.0

- 23 configurable rule IDs; static HTML via parse5, extra CSS/markup checks, axe-core WCAG checks.
- Five report formats, new-only JSON baselines, warning budgets, strict skips, safe dry runs and optional viewport screenshots/theme/wait.
- 84 catalog entries: 50 prompts, 13 guides, 6 skills, 7 linked asset sources, 8 original reference studies.
- Offline design studio, prompt composer, six CSS token presets and contrast calculation; CLI/API/MCP integrations.
- Composite GitHub action and sample workflow, VS Code task templates.
- Extended regression tests and actual browser verification.

## 0.2.0

- Added 30 English prompts, 8 guides, 4 portable agent skills, AGENTS.md, 7 license-linked asset sources and 8 visual references.
- Added offline searchable browser library with copying, filters and local demo previews.
- Added CLI prompt/resource search and retrieval, and MCP native prompts/resources and read-only search/get tools.
- Preserved the 13-rule deterministic scanner and original browser/fix commands.
- Added catalog, MCP, and browser-library regression tests.

## 0.1.0

- PostCSS-based source analysis and Babel AST inspection of static JSX/TSX.
- Playwright rendered audit at desktop and mobile viewports.
- Thirteen named rules, severity overrides and applicable thresholds.
- Deterministic findings, JSON output, source locations and DOM selectors.
- Conservative duplicate-declaration fixer.
- Read-only MCP server over stdio.
- Sample fixtures, automated tests and GitHub Actions.
