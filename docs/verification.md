# Release verification — 0.3.2

Local verification on Node.js 26.15.1 (Windows) with a real Chromium install supplied by Playwright. No browser binary or node_modules are included in the package.

- 47 Vitest tests in seven files: original source, config, CLI, MCP and browser tests plus new HTML/CSS/JSX rules, axe-core violations, dry run, baseline comparison, SARIF/Markdown/HTML, warning budget and strict skip checks, palette/contrast/compose, local screenshots and interactive HTML studio/report. On this Windows run 46 passed and the symlink-skip test was skipped because the shell cannot create symlinks without Developer Mode or elevation.
- `color/neon` emits one finding per declaration and lists each vivid color stop, so stacked gradients no longer produce repeated identical findings.
- Original 0.2.0 catalog coverage retained and extended from 57 to 84 entries. Native MCP prompts: 50; native resources: 84; read-only tools: 7.
- TypeScript build/typecheck and Prettier format check.
- Local WebP photos verified at both desktop and mobile widths; real Chromium screenshot examples and offline report from actual findings; see [demo results](demo-results.md).
- npm package dry-run with catalog and studio assets.
- A reusable GitHub composite action and example workflow, plus VS Code task templates, are included. They have not run on GitHub or in a VS Code host. Target CI versions are Node 20/22/24.

The source analyzer is deterministic and contextual heuristics are not an aesthetic judgment. axe-core checks selected WCAG rules but manual accessibility testing is essential. HTML/CSS references are fictional static design studies, not live business applications. Project content is MIT; third-party dependencies and linked sources retain separate licenses.
