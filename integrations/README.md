# Developer integrations

- **GitHub Actions:** the root action.yml is a reusable composite action. Copy github/quality.yml into the consuming project's workflows directory once the AntiSlop repository/tag exists. It installs/builds AntiSlop, checks source, and exports a report. SARIF upload is opt-in; ensure your repository supports it and grant only required permissions. For a local checkout, use a local action path. The workflow file is an example, not an already published Marketplace action.
- **VS Code:** install AntiSlop into the consuming project's dev dependencies from a local packed tarball (or actual registry version if published). Copy vscode/tasks.json into .vscode/tasks.json, merging existing tasks. Run via Tasks: Run Task. Tasks use the local Node script without external API calls. This is task integration, not a Marketplace extension.
- **MCP:** configure the shipped stdio server with an explicit workspace path. It provides rule/scan and library tools plus prompt composer, token palette and contrast tools. Read-only, no remote network service.
- **Any editor/CI:** use JSON, SARIF, Markdown, HTML or text output. Save a reviewed baseline and pass it into future scans to check only new findings.

Do not publish report artifacts containing private paths, code snippets, URLs or screenshots unless authorized. Source scans and reports are local by default.
