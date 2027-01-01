# Security

AntiSlop 0.3.x is a local developer tool, not a hosted scanning service.

- Scan only workspaces you trust and review fixes via Git.
- Audit opens pages in a fresh, headless Chromium context. The page can execute JavaScript and access network resources. Do not audit suspicious URLs or deploy this CLI as an unrestricted remote URL scanner. Use an isolated environment for untrusted sites.
- MCP exposes read-only workspace scans, rule metadata, bundled design library content and local prompt/token/contrast tooling; it does not expose browser audit or fixes. Set the workspace path explicitly and avoid granting broader filesystem privileges.
- No telemetry or remote analysis/LLM service is built into the tool. Browser audit naturally requests the target and its network resources.
- Do not embed credentials in URLs or issue reports. Optional viewport screenshots and exported reports can expose sensitive UI content, URLs and file paths; review and authorize sharing.
- HTML reports and the offline design studio do not contact external services. Never expose the browser audit as a public scanning API.

To report a vulnerability, use GitHub's private vulnerability reporting for the repository when enabled. If unavailable, open a non-sensitive issue requesting a private channel. Do not publish exploit details or secrets.
