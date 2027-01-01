import { afterAll, beforeAll, expect, it } from "vitest";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { scan } from "../src/scan.js";
import { cssAnalysis } from "../src/css.js";
import { jsxAnalysis } from "../src/jsx.js";
import { htmlAnalysis } from "../src/markup.js";
import { defaults } from "../src/config.js";
import { report, type Finding, rules } from "../src/types.js";
import {
  compareReports,
  newOnly,
  sarifReport,
  renderReport,
  readReport,
} from "../src/reporting.js";
import {
  contrastCheck,
  tokenPreset,
  palettes,
  composePrompt,
} from "../src/studio.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
let temp: string;
beforeAll(async () => {
  temp = await mkdtemp(join(tmpdir(), "antislop-v030-"));
});
afterAll(async () => {
  await rm(temp, { recursive: true, force: true });
});
const cli = (...args: string[]) =>
  spawnSync(process.execPath, ["dist/cli.js", ...args], { encoding: "utf8" });
const base: Finding = {
  rule: "a11y/contrast",
  severity: "error",
  file: "styles.css",
  line: 2,
  column: 4,
  message: "Low contrast",
  suggestion: "Improve contrast",
};
it("matches all new rule metadata to config schema", async () => {
  const schema = JSON.parse(await readFile("antislop.schema.json", "utf8"));
  expect(Object.keys(schema.properties.rules.properties)).toEqual(
    Object.keys(rules),
  );
  expect(Object.keys(rules)).toHaveLength(23);
});
it("source CSS checks fixed width, tiny text, backdrop blur and focus removal", () => {
  const r = cssAnalysis(
    "button:focus{outline:none}.hero{width:900px;font-size:9px;backdrop-filter:blur(24px)}",
    "a.css",
    defaults,
  );
  expect(r.findings.map((f) => f.rule)).toEqual(
    expect.arrayContaining([
      "a11y/focus-outline",
      "layout/fixed-width",
      "type/tiny-text",
      "effect/blur",
    ]),
  );
  expect(
    cssAnalysis(
      "button:focus{outline:none;box-shadow:0 0 0 3px blue}.hero{width:900px;max-width:100%}",
      "a.css",
      defaults,
    ).findings.some((f) =>
      ["a11y/focus-outline", "layout/fixed-width"].includes(f.rule),
    ),
  ).toBe(false);
});
it("HTML scan resolves real source locations and avoids flagging decorative alt", () => {
  const r = htmlAnalysis(
    '<!doctype html>\n<html><head><meta name="viewport" content="user-scalable=no"><style>p{font-size:9px}</style></head><body><img src="a"><img src="b" alt=""><button></button><a href="#" tabindex="2">Go</a></body></html>',
    "index.html",
    defaults,
  );
  expect(r.map((f) => f.rule)).toEqual(
    expect.arrayContaining([
      "a11y/document-lang",
      "a11y/viewport-zoom",
      "type/tiny-text",
      "a11y/image-alt",
      "a11y/empty-control",
      "a11y/positive-tabindex",
    ]),
  );
  expect(r.filter((f) => f.rule === "a11y/image-alt")).toHaveLength(1);
  expect(r.every((f) => f.line === 2)).toBe(true);
});
it("JSX static markup excludes spread props and dynamic content", () => {
  const r = jsxAnalysis(
    'const C=()=> <><img src="a"/><img {...props}/><button/><button>{label}</button><a href="#" tabIndex={3}>Go</a></>',
    "a.tsx",
    defaults,
  );
  expect(r.filter((f) => f.rule === "a11y/image-alt")).toHaveLength(1);
  expect(r.filter((f) => f.rule === "a11y/empty-control")).toHaveLength(1);
  expect(r.filter((f) => f.rule === "a11y/positive-tabindex")).toHaveLength(1);
});
it("fix dry run counts actual proposed changes and does not write", async () => {
  const f = join(temp, "duplicate.css");
  await writeFile(f, "a{color:red;color:red}");
  const dry = await scan(f, { fix: true, dryRun: true });
  expect(dry.fixed).toBe(1);
  expect(dry.dryRun).toBe(true);
  expect(await readFile(f, "utf8")).toBe("a{color:red;color:red}");
  expect(cli("fix", f, "--dry-run").stdout).toContain(
    "Would remove duplicate declarations: 1",
  );
});
it("baselines compare a multiset and ignore moved line numbers", () => {
  const old = report("scan", "old", 1, [base, { ...base, line: 5 }], []);
  const current = report(
    "scan",
    "new",
    1,
    [
      { ...base, line: 12 },
      { ...base, message: "New" },
    ],
    [],
  );
  const d = compareReports(old, current);
  expect(d.unchanged).toHaveLength(1);
  expect(d.added).toHaveLength(1);
  expect(d.resolved).toHaveLength(1);
  const fresh = newOnly(old, current);
  expect(fresh.counts.error).toBe(1);
  expect(fresh.baseline?.current).toBe(2);
  expect(() =>
    compareReports(old, report("audit", "url", 0, [], [])),
  ).toThrow();
});
it("SARIF paths, severity, rule metadata and fingerprint are real", () => {
  const r = report("scan", "x", 1, [{ ...base, file: "src/my style.css" }], []);
  const s = sarifReport(r);
  expect(s.version).toBe("2.1.0");
  expect(
    s.runs[0]!.results[0]!.locations[0]!.physicalLocation.artifactLocation.uri,
  ).toBe("src/my%20style.css");
  expect(s.runs[0]!.results[0]!.level).toBe("error");
  expect(
    s.runs[0]!.results[0]!.partialFingerprints.antislopFingerprint,
  ).toMatch(/^[0-9a-f]{64}$/);
});
it("report formats render actual values and escape script end tags", () => {
  const r = report(
    "scan",
    "x",
    1,
    [{ ...base, message: "</script><script>alert(1)</script>" }],
    [],
  );
  expect(renderReport(r, "markdown")).toContain("1 errors");
  expect(renderReport(r, "html")).not.toContain("</script><script>alert(1)");
  expect(JSON.parse(renderReport(r, "json")).findings[0].message).toContain(
    "<script>",
  );
});
it("CLI writes JSON baseline, gates new-only results, converts report and warning budget", async () => {
  const a = join(temp, "baseline.json");
  const initial = cli(
    "scan",
    "examples/slop",
    "--format",
    "json",
    "--output",
    a,
    "--fail-on",
    "none",
  );
  expect(initial.status).toBe(0);
  const report = await readReport(a);
  expect(report.findings.length).toBeGreaterThan(0);
  const same = cli(
    "scan",
    "examples/slop",
    "--baseline",
    a,
    "--format",
    "json",
  );
  expect(same.status).toBe(0);
  expect(JSON.parse(same.stdout).findings).toEqual([]);
  const sarif = cli("report", a, "--format", "sarif", "--fail-on", "none");
  expect(JSON.parse(sarif.stdout).version).toBe("2.1.0");
  const budget = cli(
    "scan",
    "examples/slop",
    "--fail-on",
    "none",
    "--max-warnings",
    "0",
  );
  expect(budget.status).toBe(1);
});
it("strict skips can fail CI for an empty source directory", async () => {
  const out = await mkdtemp(join(temp, "empty-"));
  expect(cli("scan", out, "--fail-on", "none", "--strict-skips").status).toBe(
    1,
  );
});
it("token colors and contrast math are deterministic", () => {
  expect(contrastCheck("#000", "#fff").ratio).toBe(21);
  expect(contrastCheck("#777", "#fff").aaNormal).toBe(false);
  for (const name of Object.keys(palettes)) {
    const p = tokenPreset(name);
    expect(p.css).toContain("--color-on-accent");
    expect(p.checks.every((c) => c.aaNormal)).toBe(true);
  }
  expect(() => tokenPreset("../package.json")).toThrow();
  expect(() => contrastCheck("#zzz", "#fff")).toThrow();
});
it("composer uses exact user brief and templates, not hallucinated project facts", async () => {
  const brief = {
    project: "My $& project",
    audience: "Developers",
    task: "Inspect UI",
    templates: ["saas-landing", "accessibility"],
  };
  const p = await composePrompt(brief);
  expect(p).toContain("My $& project");
  expect(p).toContain("Build a landing page");
  expect(p).not.toContain("[PRIMARY TASK]");
  await expect(
    composePrompt({ ...brief, templates: ["color-guide"] }),
  ).rejects.toThrow("Not a prompt");
  expect(
    cli("compose", "--project", "Test", "--audience", "Dev", "--task", "Review")
      .status,
  ).toBe(0);
});
it("MCP studio tools return real contrast and customized brief", async () => {
  const client = new Client({ name: "studio-test", version: "1" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [resolve("dist/mcp.js"), resolve("examples")],
  });
  try {
    await client.connect(transport);
    const contrast = await client.callTool({
      name: "check_contrast",
      arguments: { foreground: "#000", background: "#fff" },
    });
    expect(
      JSON.parse((contrast.content as { text: string }[])[0]!.text).ratio,
    ).toBe(21);
    const tokens = await client.callTool({
      name: "design_tokens",
      arguments: { preset: "saas" },
    });
    expect(
      JSON.parse((tokens.content as { text: string }[])[0]!.text).css,
    ).toContain("--color-bg");
    const prompt = await client.callTool({
      name: "compose_prompt",
      arguments: { project: "Example", audience: "Dev", task: "Review" },
    });
    expect((prompt.content as { text: string }[])[0]!.text).toContain(
      "Project: Example",
    );
  } finally {
    await client.close();
  }
}, 15000);
