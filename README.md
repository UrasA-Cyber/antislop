# AntiSlop

**v0.3.2 — Design quality toolkit**

**Lint the interface, not the imagination.**

A deterministic, local-first UI linter, accessibility audit, **design studio and resource library** for AI-assisted development. Catch measurable design inconsistencies, decorative excess and accessibility issues before shipping, then improve the interface with actionable guides and prompts.

![MIT License](https://img.shields.io/badge/license-MIT-2b5b42)
![Node.js](https://img.shields.io/badge/node-%3E%3D20.19-2b5b42)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6)

No API key. No paid plan. No LLM calls. No fabricated quality score.

## Why AntiSlop?

AI coding tools can produce functional interfaces with a surprisingly repetitive visual vocabulary: stacked gradients, glowing shadows, inconsistent spacing and low-contrast text. AntiSlop turns observable signals into actionable findings, not blanket judgments about your taste.

Design is contextual. Every subjective rule can be disabled or tuned. The tool does not attempt to determine who wrote your UI.

## Quick start

Requires **Node.js 20.19+** and npm. This release is distributed as source; npm registry publication is not required.

```bash
git clone https://github.com/UrasA-Cyber/antislop.git
cd antislop
npm ci
npm run build
npm link

antislop scan examples/slop
antislop scan examples/clean
```

You can also use `node dist/cli.js` without a global link. From an extracted release ZIP, start with `npm ci`.

### Scan your project

```bash
antislop scan .
antislop scan ./src --format json
antislop scan . --fail-on warn --format json --output antislop-report.json
antislop rules
```

Example findings from the bundled noisy fixture:

```text
[WARN] jsx/utility-effects
  Decorative utility cluster: rounded-3xl bg-gradient-to-r shadow-2xl backdrop-blur-xl animate-pulse

[ERROR] a11y/contrast
  Literal foreground/background contrast 1.26:1 (below both AA thresholds).
```

The full CLI reports actual paths, line/column numbers, severity, evidence and suggestions where available. The quiet fixture returns no findings under the same defaults.

### Report formats and baselines

Export five formats from scan, audit, fix or an existing JSON report:

```bash
antislop scan . --format html --output report.html --fail-on none
antislop scan . --format sarif --output antislop.sarif
antislop scan . --format json --output antislop-baseline.json --fail-on none
antislop scan . --baseline antislop-baseline.json --max-warnings 5
antislop report antislop-baseline.json --format markdown --fail-on none
antislop compare antislop-baseline.json current.json --json
```

[Open the bundled interactive sample report](docs/sample-report.html) or download it and open locally.

![Interactive report preview](docs/images/report.png)

Baseline mode compares a multiset of findings by rule, severity, relative file/URL, selector, viewport and exact evidence message (ignoring changed line numbers); it reports only new findings. Use full comparable JSON reports, not already-filtered outputs. Never silently refresh a baseline. With `--max-warnings N`, more than N warnings also fails independent of `--fail-on`. Add `--strict-skips` to fail on any reported skipped checks. Files written by `--output` never overwrite an existing file. Avoid sharing private report content.

### Audit a rendered page

```bash
npx playwright install chromium
antislop audit http://localhost:3000
antislop audit https://example.com --viewport 390x844 --viewport 1440x900
antislop audit http://localhost:3000 --theme dark --wait-ms 500 --screenshot-dir ./audit-shots
```

On Linux CI, use `npx playwright install --with-deps chromium`. To use an existing Chromium binary, pass `--browser-path /path/to/chromium` or set `ANTISLOP_CHROMIUM_PATH`.

The browser checks real computed styles and document dimensions at desktop and mobile sizes, plus axe-core WCAG-tagged accessibility checks (excluding color contrast to avoid overlap with the built-in contrast rule). Unavailable axe checks are reported as skips. Optional `--wait-ms` allows bounded post-navigation wait; optional `--theme` sets color preference. Optional `--screenshot-dir` writes actual viewport screenshots locally and refuses to overwrite them. Audit only trusted pages; screenshots may expose private content. Reduced-motion is tested by emulating the preference. See [coverage boundaries](docs/rules.md#coverage-boundaries).

### Apply conservative fixes

```bash
antislop fix ./src --dry-run
antislop fix ./src
git diff
```

A dry run previews removals and preserves the actual findings; no files are changed. The fixer only removes adjacent, identical CSS declarations. It preserves differing values, fallback properties, importance and intervening comments. Design changes are suggestions, not silent rewrites.

## Offline design library

A practical companion to the linter: **84 bundled entries**, with no account, network request or API key needed.

| Library | Contents |
| --- | --- |
| [Prompts](prompts) | 50 copyable English prompts covering planning, branding, page types, UI components, imagery and QA |
| [Guides](design-guides) | 13 practical design guides, including color and typography token examples |
| [Agent workflows](skills) | 6 portable `SKILL.md` instructions for design, review, assets and responsive QA |
| [Asset-source directory](resources) | 7 external image, illustration, icon and font providers with official license links |
| [Visual reference studies](references) | 6 original HTML/CSS studies and the 2 existing noisy/quiet fixtures |

Three image-led studies (Swiss studio, editorial journal and premium retail) include original photorealistic AI-generated WebP assets, with [provenance and usage notes](references/assets/README.md). Data and dashboard studies remain intentionally image-free. All references work offline.

### Browse and copy offline

Open [`library/index.html`](library/index.html) from your extracted project in a browser. Search, filter by category/type, preview actual screenshots, open local demos and copy a prompt or guide. No development server needed. GitHub's source viewer may display HTML as code; download or clone to use it locally.

![Offline AntiSlop library](docs/images/library.png)

### CLI library

```bash
antislop prompts "saas"
antislop prompt anti-slop-master
antislop prompt saas-landing > my-prompt.md
antislop resources "typography"
antislop resource color-guide
antislop resource antislop-review
antislop resource unsplash --json
antislop library
```

`prompts` and `resources` list entries; pass `--json` for machine-readable data. `prompt <id>` and `resource <id>` print the exact bundled Markdown; use it as input to your preferred coding assistant. The `library` command prints the local browser library path. The library is a curated, local catalog, not a generative AI service.

### Offline design studio

Open [`library/studio.html`](library/studio.html) for a custom prompt composer, six semantic token palettes and a live opaque-color contrast calculator. It runs without any AI API and does not grade aesthetics.

![Design studio](docs/images/studio.png)

CLI equivalents and read-only MCP tools are available:

```bash
antislop tokens
antislop tokens saas --json
antislop contrast "#17212d" "#ffffff"
antislop compose --project "Notes app" --audience "Developers" --task "Organize notes" --include saas-landing
```

Contrast results expose raw ratios and AA/AAA thresholds. Preset token values are original starting points, not full design systems or accessibility guarantees. The composer includes the supplied brief and selected templates verbatim; remaining placeholders must be resolved by the user or agent.

### Original visual references

| Swiss-inspired | Calm SaaS |
| --- | --- |
| [![Swiss editorial](references/images/swiss.png)](references/demos/swiss.html) | [![Calm SaaS](references/images/saas.png)](references/demos/saas.html) |
| Editorial grid, strong typography | Focused product preview and information hierarchy |
| [![Magazine](references/images/editorial.png)](references/demos/editorial.html) | [![Technical dark](references/images/technical.png)](references/demos/technical.html) |
| Reading rhythm and serif type | Legible dark technical style |
| [![Modular workspace](references/images/modular.png)](references/demos/modular.html) | [![Premium retail](references/images/retail.png)](references/demos/retail.html) |
| Meaningful task modules | Product-led warm visual tone |

Each specimen is an original fictional static HTML/CSS composition, not a commercial template or live application. Preview real screenshots offline and inspect the source. Swiss, editorial and retail use original AI-generated photorealistic visual concepts, with local assets and provenance. SaaS, technical and workspace studies prioritize useful sample interfaces rather than unrelated imagery. Replace illustrative photos with verified imagery for production when real product/location accuracy matters.

### Add guidance to your AI coding workflow

- Read or adapt [AGENTS.md](AGENTS.md) to your project; it is not an automatic global installation.
- Use one of the portable [skills](skills) with an agent or client that supports its file format, or provide it directly as context.
- Start from the master prompt, add a page-specific prompt and your actual project brief, then scan and audit the result.
- Review [asset licensing](resources/ASSET-LICENSES.md). Bundled original material is MIT. External links are not relicensed, no stock asset or font binary is bundled.

## What it checks

| Area | Signals |
| --- | --- |
| Color | Saturated colors, palette size |
| Effects | Gradient repetition, glow, large corners |
| Typography | Font-stack consistency |
| Layout | Pixel spacing diversity, rendered horizontal overflow |
| Accessibility | Literal/rendered contrast, persistent motion |
| Source | Duplicate CSS declarations, static decorative JSX utilities, HTML parsing and inline CSS, parsing errors |
| Static accessibility | Missing alt, empty controls, positive tabindex, focus outline, document lang, zoom restrictions |
| Style heuristics | Large fixed widths, small text and backdrop blur |
| Rendered accessibility | axe-core WCAG-tagged checks, contrast and reduced motion |

See the [23-rule reference](docs/rules.md) for exact thresholds, evidence and limitations.

## Configuration

Run `antislop init` to create a starter config. Alternatively, create `antislop.config.json` in the scanned directory (or next to a scanned file):

```json
{
  "ignore": ["**/generated/**", "**/legacy/**"],
  "rules": {
    "color/neon": "off",
    "effect/glow": { "severity": "warn", "threshold": 28 },
    "shape/radius": { "severity": "info", "threshold": 32 },
    "a11y/contrast": "error"
  }
}
```

Use `--config path/to/config.json` to choose a file explicitly. Ignore patterns use root-relative Node.js glob matching; dependency/build folders and symbolic links are skipped. Audit reads config from the current directory unless given an explicit path. See the [JSON schema](antislop.schema.json) for editor integration.

Severities: `off`, `info`, `warn`, `error`. Only rules with numeric thresholds accept threshold overrides.

## MCP integration

AntiSlop includes an MCP server using the official TypeScript SDK over stdio. It exposes seven read-only tools: `scan_ui`, `list_rules`, `search_library`, `get_library_item`, `compose_prompt`, `design_tokens`, and `check_contrast`. It also registers all 50 native MCP prompts and 84 Markdown resources. Compatible clients can list and retrieve them directly.

After building, configure a compatible MCP client with absolute paths:

```json
{
  "mcpServers": {
    "antislop": {
      "command": "node",
      "args": [
        "/absolute/path/to/antislop/dist/mcp.js",
        "/absolute/path/to/your-project"
      ]
    }
  }
}
```

Ask your coding agent: **"Run AntiSlop on my UI and propose targeted fixes. Preserve my brand identity and explain any ignored warning."**

The server restricts scans to the configured workspace and does not allow modification or browser/network audit. It returns the first 200 findings with full counts; use the CLI for complete output and custom rule configuration. The server uses default rules. Library tools return bundled content by exact catalog ID, with no external reads or network access. For example, call `search_library` with `{"query":"SaaS","kind":"prompt"}` and then `get_library_item` with `{"id":"saas-landing"}`. Native MCP clients can also request `antislop://library/color-guide` or the `anti-slop-master` prompt. The visual reference records describe local demo/image paths; they do not embed screenshots into MCP responses.

## CI integration

```yaml
- run: npm ci
- run: npm run build
- run: node dist/cli.js scan ./src --fail-on error --format json
```

Exit codes: **0** = no finding at configured failure level; **1** = threshold reached; **2** = command/configuration/runtime error. Use `--fail-on none` for report-only mode. The repository includes a GitHub Actions CI workflow running builds, tests and a fixture scan. A reusable composite [action.yml](action.yml) and [consumer workflow](integrations/github/quality.yml) are ready for use after the repository/tag is actually published. [VS Code tasks](integrations/vscode/tasks.json) call a local installed CLI; this is task integration, not a Marketplace extension. See [integration instructions](integrations/README.md).

## Examples

The same small notes interface is provided in two variants: [noisy fixture](examples/slop) and [quiet fixture](examples/clean). Both are original test fixtures, not copied products. They're deliberately different to make rule behavior reproducible; zero warnings isn't a certificate of good design.

| Noisy fixture | Quiet fixture |
| --- | --- |
| ![Noisy sample](docs/images/slop.png) | ![Quiet sample](docs/images/clean.png) |

See the [measured fixture results](docs/demo-results.md). Regenerate the screenshots and counts with `npm run demo`.

Serve them locally using any static HTTP server, for example:

```bash
python -m http.server 4173 --directory examples
# In another terminal:
antislop audit http://localhost:4173/slop/
antislop audit http://localhost:4173/clean/
```

## Development

```bash
npm ci
npx playwright install chromium
npm test
npm run test:unit
npm run typecheck
npm pack --dry-run
```

The 47-test Vitest suite covers parsing, rule configuration, actual color math, safe fixes, CLI exit codes, path confinement, the real MCP stdio handshake, and Chromium tests against local HTTP fixtures. It also covers baseline comparisons, SARIF export, dry-run safety, HTML reporting, real axe violations, screenshots, the design studio, catalog integrity, CLI retrieval, native MCP prompt/resource calls, offline filtering/copy behavior, and desktop/mobile reference layout. No external site is required for tests.

On Windows, creating symlinks requires Developer Mode or an elevated shell; the symlink-skip test detects this and reports as skipped instead of failing. Resolved browser tests use Playwright's Chromium (`npx playwright install chromium`).

Run `npm run library:build` after editing Markdown/catalog entries; rebuild original reference pages and screenshots with `npm run references:build`. The generated library is committed for offline use.

Architecture: PostCSS + Babel parser → deterministic findings → CLI/JSON report. Playwright → computed style snapshot → browser findings. The MCP adapter calls the same source scanner and offline tooling. HTML source uses parse5; axe-core runs in the rendered page. All third-party dependencies retain their own licenses.

## Contributing

Help improve detection precision, add measured rules or reduce false positives. See [CONTRIBUTING.md](CONTRIBUTING.md). Please include reproducible examples instead of purely subjective design judgments.

## License

MIT © 2027 Uras AKAS. See [LICENSE](LICENSE). The dependency axe-core is MPL-2.0; parse5 is MIT. Dependencies are installed through npm and retain their respective licenses. Project content and original reference screenshots are MIT; third-party providers have separate terms documented in [asset licensing](resources/ASSET-LICENSES.md).
