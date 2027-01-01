import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { rules, report, type Report, type Finding } from "./types.js";
export type ReportFormat = "text" | "json" | "markdown" | "sarif" | "html";
export function fingerprint(f: Finding): string {
  return createHash("sha256")
    .update(
      JSON.stringify([
        f.rule,
        f.severity,
        f.file.replaceAll("\\", "/"),
        f.selector ?? "",
        f.viewport ?? "",
        f.message,
      ]),
    )
    .digest("hex");
}
export function compareReports(previous: Report, current: Report) {
  if ((previous.mode === "audit") !== (current.mode === "audit"))
    throw new Error("Compare reports with the same source/audit mode.");
  const available = new Map<string, Finding[]>();
  for (const f of previous.findings) {
    const key = fingerprint(f),
      bucket = available.get(key) ?? [];
    bucket.push(f);
    available.set(key, bucket);
  }
  const added: Finding[] = [],
    unchanged: Finding[] = [];
  for (const f of current.findings) {
    const bucket = available.get(fingerprint(f));
    if (bucket?.length) {
      bucket.pop();
      unchanged.push(f);
    } else added.push(f);
  }
  const resolved = [...available.values()].flat();
  return { added, resolved, unchanged };
}
export function newOnly(previous: Report, current: Report): Report {
  const delta = compareReports(previous, current);
  return {
    ...current,
    ...report(
      current.mode,
      current.target,
      current.inspected,
      [...delta.added],
      current.skipped,
      current.fixed,
    ),
    baseline: {
      previous: previous.findings.length,
      current: current.findings.length,
      unchanged: delta.unchanged.length,
      resolved: delta.resolved.length,
    },
  };
}
export async function readReport(path: string): Promise<Report> {
  const r = JSON.parse(await readFile(path, "utf8")) as Report;
  if (
    !r ||
    !["scan", "audit", "fix"].includes(r.mode) ||
    typeof r.target !== "string" ||
    !Number.isInteger(r.inspected) ||
    !Array.isArray(r.findings) ||
    !Array.isArray(r.skipped) ||
    !r.skipped.every((x) => typeof x === "string")
  )
    throw new Error("Invalid AntiSlop JSON report: " + path);
  for (const f of r.findings)
    if (
      !f ||
      typeof f.rule !== "string" ||
      typeof f.file !== "string" ||
      typeof f.message !== "string" ||
      typeof f.suggestion !== "string" ||
      !["error", "warn", "info"].includes(f.severity) ||
      ["selector", "viewport"].some(
        (k) => (f as any)[k] !== undefined && typeof (f as any)[k] !== "string",
      ) ||
      [f.line, f.column].some(
        (v) => v !== undefined && (!Number.isInteger(v) || v < 1),
      )
    )
      throw new Error("Invalid finding in " + path);
  return {
    ...r,
    ...report(r.mode, r.target, r.inspected, r.findings, r.skipped, r.fixed),
  };
}
function physical(f: Finding) {
  const uri = /^https?:\/\//.test(f.file)
    ? f.file
    : f.file.split("/").map(encodeURIComponent).join("/");
  return {
    physicalLocation: {
      artifactLocation: { uri },
      ...(f.line
        ? { region: { startLine: f.line, startColumn: f.column ?? 1 } }
        : {}),
    },
  };
}
export function sarifReport(r: Report) {
  const used = [...new Set(r.findings.map((f) => f.rule))].sort();
  return {
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    version: "2.1.0",
    runs: [
      {
        tool: {
          driver: {
            name: "AntiSlop",
            informationUri: "https://github.com/UrasA-Cyber/antislop",
            rules: used.map((id) => ({
              id,
              shortDescription: {
                text: Object.hasOwn(rules, id)
                  ? rules[id as keyof typeof rules].description
                  : id,
              },
            })),
          },
        },
        results: r.findings.map((f) => ({
          ruleId: f.rule,
          ruleIndex: used.indexOf(f.rule),
          level:
            f.severity === "warn"
              ? "warning"
              : f.severity === "info"
                ? "note"
                : "error",
          message: { text: f.message + " " + f.suggestion },
          locations: [physical(f)],
          partialFingerprints: { antislopFingerprint: fingerprint(f) },
          properties: {
            ...(f.selector ? { selector: f.selector } : {}),
            ...(f.viewport ? { viewport: f.viewport } : {}),
          },
        })),
      },
    ],
  };
}
const md = (s: string) =>
  s.replace(/[\\`*_[\]<>|]/g, "\\$&").replace(/\r?\n/g, " ");
export function markdownReport(r: Report): string {
  return [
    "# AntiSlop report",
    "",
    "Target: " + md(r.target),
    "",
    `**${r.counts.error} errors · ${r.counts.warn} warnings · ${r.counts.info} notes**`,
    "",
    `Inspected: ${r.inspected}. ${r.baseline ? "New findings only; " + r.baseline.unchanged + " existing findings excluded." : ""}`,
    "",
    ...r.findings.flatMap((f) => [
      `- **${f.severity.toUpperCase()} · ${md(f.rule)}** — ${md(f.file)}${f.line ? ":" + f.line : ""}${f.viewport ? " (" + md(f.viewport) + ")" : ""}`,
      `  - ${md(f.message)}`,
      `  - ${md(f.suggestion)}`,
    ]),
    ...r.skipped.map((s) => "- Skipped: " + md(s)),
  ].join("\n");
}
export function htmlReport(r: Report): string {
  const payload = JSON.stringify(r).replaceAll("<", "\\u003c");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AntiSlop report</title><style>
*{box-sizing:border-box}body{font:15px/1.5 system-ui,sans-serif;background:#f4f3ee;color:#202622;margin:0}main{max-width:1180px;margin:auto;padding:34px 24px}h1{font-size:42px;letter-spacing:-.05em;margin:0}p{overflow-wrap:anywhere}header{border-bottom:1px solid #cdd3cb;padding-bottom:16px}header p{margin:4px 0;color:#4c5c50}.summary{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;padding:18px 0}.stat{background:#fff;padding:18px;border:1px solid #d4d9d1;border-radius:5px}.stat b{display:block;font-size:34px}.error{color:#a52c2c}.warn{color:#87530a}.info{color:#275387}label{font-weight:600;display:block;margin-bottom:4px}input,select{width:100%;min-height:40px;font:inherit;padding:7px;border:1px solid #87958a;background:white;border-radius:4px}.filters{display:grid;grid-template-columns:2fr 1fr 1fr;gap:10px}.finding{border:1px solid #d4d9d1;background:white;margin:10px 0;padding:15px;border-radius:5px;overflow-wrap:anywhere}h2{font-size:18px;margin:0}.finding p{margin:5px 0}.loc{font-size:13px;color:#4c5c50}.small{color:#4c5c50;font-size:13px}details{margin:15px 0}li{overflow-wrap:anywhere}button{font:inherit;background:#315d46;color:white;border:0;padding:9px 14px;border-radius:4px;cursor:pointer}:focus-visible{outline:3px solid #245c86;outline-offset:3px}@media(max-width:620px){main{padding:16px}.summary{gap:6px}.stat{padding:10px}.stat b{font-size:26px}.filters{grid-template-columns:1fr}.finding{padding:12px}}
</style></head><body><main><header><h1>AntiSlop report</h1><p id="target"></p><p id="scope"></p></header><section class="summary" aria-label="Finding counts" id="summary"></section><div class="filters"><div><label for="query">Search findings</label><input id="query" type="search" placeholder="Rule, file, message…"></div><div><label for="severity">Severity</label><select id="severity"><option value="">All severities</option><option value="error">Errors</option><option value="warn">Warnings</option><option value="info">Notes</option></select></div><div><label for="rule">Rule</label><select id="rule"><option value="">All rules</option></select></div></div><p id="count" role="status"></p><div id="findings"></div><button type="button" id="more">Show more findings</button><details id="skips"><summary>Skipped checks</summary><ul id="skipped"></ul></details></main><script type="application/json" id="data">${payload}</script><script>
"use strict";const r=JSON.parse(document.getElementById("data").textContent);const e=id=>document.getElementById(id),n=(tag,text)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;return x};let limit=100;e("target").textContent=r.target;e("scope").textContent=r.mode+" · "+r.inspected+" inspected"+(r.baseline?" · new findings only ("+r.baseline.unchanged+" existing excluded)":"")+(r.dryRun?" · preview only":"");for(const [key,label] of [["error","Errors"],["warn","Warnings"],["info","Notes"]]){const b=n("div");b.className="stat "+key;b.append(n("b",r.counts[key]),n("span",label));e("summary").append(b)}for(const rule of [...new Set(r.findings.map(f=>f.rule))].sort()){const opt=n("option",rule);opt.value=rule;e("rule").append(opt)}for(const skip of r.skipped)e("skipped").append(n("li",skip));e("skips").hidden=!r.skipped.length;function render(){const q=e("query").value.toLowerCase();const items=r.findings.filter(f=>(!e("severity").value||f.severity===e("severity").value)&&(!e("rule").value||f.rule===e("rule").value)&&[f.rule,f.file,f.message,f.suggestion,f.selector||""].join(" ").toLowerCase().includes(q));e("count").textContent=items.length+" matching findings · showing "+Math.min(limit,items.length);e("findings").replaceChildren();for(const f of items.slice(0,limit)){const a=n("article");a.className="finding";const h=n("h2",f.severity.toUpperCase()+" · "+f.rule);h.className=f.severity;const loc=n("p",f.file+(f.line?":"+f.line+":"+(f.column||1):"")+(f.viewport?" @ "+f.viewport:"")+(f.selector?" · "+f.selector:""));loc.className="loc";a.append(h,loc,n("p",f.message),n("p","Suggestion: "+f.suggestion));e("findings").append(a)}e("more").hidden=items.length<=limit}for(const id of ["query","severity","rule"])e(id).addEventListener("input",()=>{limit=100;render()});e("more").addEventListener("click",()=>{limit+=100;render()});render();
</script></body></html>`;
}
export function renderReport(r: Report, format: ReportFormat): string {
  if (format === "json") return JSON.stringify(r, null, 2);
  if (format === "sarif") return JSON.stringify(sarifReport(r), null, 2);
  if (format === "html") return htmlReport(r);
  if (format === "markdown") return markdownReport(r);
  const lines = [
    `AntiSlop · ${r.mode} · ${r.target}`,
    `Inspected: ${r.inspected}`,
    ...(r.baseline
      ? [
          `New findings only · ${r.baseline.unchanged} existing excluded; ${r.baseline.resolved} resolved`,
        ]
      : []),
  ];
  for (const f of r.findings)
    lines.push(
      `\n[${f.severity.toUpperCase()}] ${f.rule}  ${f.file}${f.line ? ":" + f.line + ":" + (f.column ?? 1) : ""}${f.viewport ? " @ " + f.viewport : ""}${f.selector ? " · " + f.selector : ""}\n  ${f.message}\n  → ${f.suggestion}`,
    );
  for (const s of r.skipped) lines.push("Skipped: " + s);
  if (r.fixed !== undefined)
    lines.push(
      (r.dryRun ? "Would remove" : "Removed") +
        " duplicate declarations: " +
        r.fixed,
    );
  lines.push(
    `\n${r.counts.error} errors · ${r.counts.warn} warnings · ${r.counts.info} notes`,
  );
  return lines.join("\n");
}
