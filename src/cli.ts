#!/usr/bin/env node
import { Command, CommanderError, InvalidArgumentError } from "commander";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { scan } from "./scan.js";
import { audit } from "./audit.js";
import { loadConfig } from "./config.js";
import { rules, type Report } from "./types.js";
import {
  renderReport,
  readReport,
  newOnly,
  compareReports,
  type ReportFormat,
} from "./reporting.js";
import {
  composePrompt,
  tokenPreset,
  palettes,
  contrastCheck,
} from "./studio.js";
import {
  searchCatalog,
  getCatalogItem,
  libraryPath,
  type CatalogKind,
} from "./catalog.js";
const program = new Command();
const pkg = JSON.parse(
  await readFile(new URL("../package.json", import.meta.url), "utf8"),
);
program
  .name("antislop")
  .description("Deterministic UI design & accessibility linter")
  .version(pkg.version)
  .exitOverride();
type Flags = {
  format: string;
  failOn: string;
  config?: string;
  output?: string;
  browserPath?: string;
  viewport?: string[];
  baseline?: string;
  maxWarnings?: number;
  strictSkips?: boolean;
  dryRun?: boolean;
  waitMs?: number;
  theme?: "light" | "dark" | "no-preference";
  screenshotDir?: string;
};
function common(command: Command) {
  return command
    .option("-c, --config <path>", "JSON configuration")
    .option(
      "-f, --format <format>",
      "text, json, markdown, sarif or html",
      "text",
    )
    .option(
      "--baseline <json>",
      "Report only findings not present in the previous JSON report",
    )
    .option(
      "--max-warnings <count>",
      "Fail when warning count exceeds this budget",
      nonnegativeInteger,
    )
    .option("--fail-on <level>", "error, warn, info or none", "error")
    .option("--strict-skips", "Fail if any checks or files were skipped")
    .option("-o, --output <path>", "also write report to a file");
}
function nonnegativeInteger(value: string) {
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)))
    throw new InvalidArgumentError("Expected nonnegative integer");
  return Number(value);
}
function validate(flags: Flags) {
  if (!["text", "json", "markdown", "sarif", "html"].includes(flags.format))
    throw new InvalidArgumentError(
      "format must be text, json, markdown, sarif or html",
    );
  if (!["error", "warn", "info", "none"].includes(flags.failOn))
    throw new InvalidArgumentError("fail-on must be error, warn, info or none");
}
async function output(r: Report, flags: Flags) {
  if (flags.baseline) r = newOnly(await readReport(flags.baseline), r);
  const str = renderReport(r, flags.format as ReportFormat);
  if (flags.output)
    await writeFile(resolve(flags.output), str + "\n", { flag: "wx" });
  console.log(str);
  if (
    flags.failOn !== "none" &&
    (r.counts.error > 0 ||
      (["warn", "info"].includes(flags.failOn) && r.counts.warn > 0) ||
      (flags.failOn === "info" && r.counts.info > 0))
  )
    process.exitCode = 1;
  if (flags.strictSkips && r.skipped.length) process.exitCode = 1;
  if (flags.maxWarnings !== undefined && r.counts.warn > flags.maxWarnings)
    process.exitCode = 1;
}
for (const mode of ["scan", "fix"] as const) {
  common(
    program
      .command(mode)
      .description(
        mode === "scan"
          ? "Analyze CSS and JSX/TSX source"
          : "Remove adjacent identical CSS declarations; then rescan",
      )
      .argument("[path]", "project or file", "."),
  )
    .option("--dry-run", "Preview fixes without writing (fix command only)")
    .action(async (path: string, flags: Flags) => {
      validate(flags);
      if (flags.dryRun && mode !== "fix")
        throw new Error("--dry-run applies to fix only");
      if (flags.baseline) await readReport(flags.baseline);
      await output(
        await scan(path, {
          configPath: flags.config,
          fix: mode === "fix",
          dryRun: flags.dryRun,
        }),
        flags,
      );
    });
}
common(
  program
    .command("audit")
    .description("Inspect rendered UI in Chromium")
    .argument("<url>", "HTTP(S) page"),
)
  .option("--browser-path <path>", "existing Chromium binary")
  .option(
    "--wait-ms <milliseconds>",
    "Wait after navigation (0–10000)",
    nonnegativeInteger,
  )
  .option("--theme <scheme>", "light, dark or no-preference")
  .option(
    "--screenshot-dir <directory>",
    "Save local viewport screenshots (never overwrites)",
  )
  .option(
    "--viewport <WxH>",
    "repeat to set custom viewport",
    (value: string, prev: string[]) => [...prev, value],
    [] as string[],
  )
  .action(async (url: string, flags: Flags) => {
    validate(flags);
    const viewports = flags.viewport?.length
      ? flags.viewport.map((v) => {
          if (!/^\d+x\d+$/.test(v)) throw new Error("Viewport must be WxH");
          const [width, height] = v.split("x").map(Number);
          return { width: width!, height: height! };
        })
      : undefined;
    await output(
      await audit(url, {
        config: await loadConfig(".", flags.config),
        viewports,
        executablePath: flags.browserPath,
        waitMs: flags.waitMs,
        colorScheme: flags.theme,
        screenshotDir: flags.screenshotDir,
      }),
      flags,
    );
  });
common(
  program
    .command("report")
    .description("Convert an existing JSON report to another format")
    .argument("<json>"),
).action(async (path: string, flags: Flags) => {
  validate(flags);
  await output(await readReport(path), flags);
});
program
  .command("compare")
  .description("Compare two JSON reports (multiset of normalized findings)")
  .argument("<previous>")
  .argument("<current>")
  .option("--json", "Output added, resolved and unchanged findings")
  .action(
    async (previous: string, current: string, flags: { json?: boolean }) => {
      const delta = compareReports(
        await readReport(previous),
        await readReport(current),
      );
      console.log(
        flags.json
          ? JSON.stringify(delta, null, 2)
          : `Added: ${delta.added.length} · Resolved: ${delta.resolved.length} · Unchanged: ${delta.unchanged.length}\n` +
              delta.added
                .map((f) => "+ " + f.rule + " " + f.file + " " + f.message)
                .concat(
                  delta.resolved.map(
                    (f) => "- " + f.rule + " " + f.file + " " + f.message,
                  ),
                )
                .join("\n"),
      );
    },
  );
program
  .command("rules")
  .description("List available rules and defaults")
  .action(() => console.log(JSON.stringify(rules, null, 2)));
program
  .command("init")
  .description("Create a starter config (never overwrites)")
  .action(async () => {
    const file = resolve("antislop.config.json");
    await writeFile(
      file,
      JSON.stringify(
        {
          ignore: ["**/storybook-static/**"],
          rules: { "color/neon": "warn", "shape/radius": "info" },
        },
        null,
        2,
      ) + "\n",
      { flag: "wx" },
    );
    console.log("Created " + file);
  });
for (const [name, kinds] of [
  ["prompts", ["prompt"]],
  ["resources", ["guide", "skill", "resource", "reference"]],
] as [string, CatalogKind[]][]) {
  program
    .command(name)
    .description("Search the bundled design library")
    .argument("[query]", "Search titles, categories and descriptions", "")
    .option("--json", "Return metadata as JSON")
    .action(async (query: string, flags: { json?: boolean }) => {
      const items = await searchCatalog(query, kinds);
      console.log(
        flags.json
          ? JSON.stringify(items, null, 2)
          : items
              .map(
                (item) =>
                  `${item.id}  [${item.category}]  ${item.title} — ${item.description}`,
              )
              .join("\n") || "No matching items.",
      );
    });
}
for (const [name, kinds] of [
  ["prompt", ["prompt"]],
  ["resource", ["guide", "skill", "resource", "reference"]],
] as [string, CatalogKind[]][]) {
  program
    .command(name)
    .description("Print a copyable bundled prompt or resource")
    .argument("<id>", "Exact catalog ID")
    .option("--json", "Return content and metadata as JSON")
    .action(async (id: string, flags: { json?: boolean }) => {
      const item = await getCatalogItem(id);
      if (!kinds.includes(item.kind))
        throw new Error(
          "Use the appropriate prompt or resource command for " + id,
        );
      if (flags.json) console.log(JSON.stringify(item, null, 2));
      else process.stdout.write(item.content);
    });
}
program
  .command("library")
  .description("Print the path to the offline browser library")
  .action(() => console.log(libraryPath));
program
  .command("contrast")
  .description("Calculate actual WCAG contrast for two opaque colors")
  .argument("<foreground>")
  .argument("<background>")
  .action((fg: string, bg: string) =>
    console.log(JSON.stringify(contrastCheck(fg, bg), null, 2)),
  );
program
  .command("tokens")
  .description("List or export a design token preset")
  .argument("[preset]")
  .option("--json", "Return colors, CSS and contrast checks as JSON")
  .action((name: string | undefined, flags: { json?: boolean }) => {
    if (!name) {
      console.log(Object.keys(palettes).join("\n"));
      return;
    }
    const result = tokenPreset(name);
    console.log(flags.json ? JSON.stringify(result, null, 2) : result.css);
  });
program
  .command("compose")
  .description("Assemble a custom prompt offline from your brief and templates")
  .requiredOption("--project <text>")
  .requiredOption("--audience <text>")
  .requiredOption("--task <text>")
  .option("--direction <text>")
  .option("--constraints <text>")
  .option(
    "--include <id>",
    "Repeat to add up to six prompts",
    (v: string, prev: string[]) => [...prev, v],
    [] as string[],
  )
  .action(
    async (flags: {
      project: string;
      audience: string;
      task: string;
      direction?: string;
      constraints?: string;
      include: string[];
    }) => {
      process.stdout.write(
        await composePrompt({ ...flags, templates: flags.include }),
      );
    },
  );
try {
  await program.parseAsync(process.argv);
} catch (error) {
  if (error instanceof CommanderError && error.exitCode === 0) {
    process.exitCode = 0;
  } else {
    console.error("AntiSlop: " + (error as Error).message);
    process.exitCode = 2;
  }
}
