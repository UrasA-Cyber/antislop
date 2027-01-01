import {
  readFile,
  readdir,
  lstat,
  writeFile,
  rename,
  unlink,
  realpath,
} from "node:fs/promises";
import {
  resolve,
  relative,
  dirname,
  extname,
  basename,
  matchesGlob,
  sep,
  join,
  isAbsolute,
} from "node:path";
import { randomUUID } from "node:crypto";
import { cssAnalysis } from "./css.js";
import { htmlAnalysis } from "./markup.js";
import { jsxAnalysis } from "./jsx.js";
import { loadConfig } from "./config.js";
import {
  emit,
  report,
  type Config,
  type Finding,
  type Report,
} from "./types.js";
const ignored = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  "coverage",
  ".next",
  ".nuxt",
  ".output",
  ".cache",
  ".turbo",
  "vendor",
]);
const maxBytes = 2_000_000;
export async function confinedPath(
  root: string,
  target: string,
): Promise<string> {
  const base = await realpath(root),
    path = await realpath(resolve(base, target));
  const rel = relative(base, path);
  if (rel === ".." || rel.startsWith(".." + sep) || isAbsolute(rel))
    throw new Error("Path must remain inside the configured workspace.");
  return path;
}
export async function scan(
  target: string,
  options: {
    config?: Config;
    configPath?: string;
    fix?: boolean;
    dryRun?: boolean;
  } = {},
): Promise<Report> {
  const absolute = resolve(target),
    initial = await lstat(absolute);
  if (initial.isSymbolicLink())
    throw new Error("Symbolic-link targets are not scanned.");
  const config =
    options.config ?? (await loadConfig(absolute, options.configPath));
  const findings: Finding[] = [],
    skipped: string[] = [];
  let inspected = 0,
    fixed = 0;
  const base = initial.isDirectory() ? absolute : dirname(absolute);
  const walk = async (path: string): Promise<void> => {
    const rel = relative(base, path).split(sep).join("/") || ".";
    const name = basename(path);
    if (
      path !== absolute &&
      (ignored.has(name) ||
        config.ignore.some(
          (pattern) =>
            matchesGlob(rel, pattern) || matchesGlob(rel + "/", pattern),
        ))
    )
      return;
    const st = await lstat(path);
    if (st.isSymbolicLink()) {
      skipped.push(rel + ": symbolic link");
      return;
    }
    if (st.isDirectory()) {
      for (const entry of (await readdir(path)).sort())
        await walk(join(path, entry));
      return;
    }
    if (
      !st.isFile() ||
      !/\.(css|html|htm|jsx|tsx|js|ts)$/i.test(name) ||
      /\.min\.css$|\.min\.js$|\.d\.ts$/i.test(name)
    )
      return;
    if (st.size > maxBytes) {
      skipped.push(rel + ": exceeds 2 MB");
      return;
    }
    inspected++;
    try {
      const source = await readFile(path, "utf8");
      if (extname(name).toLowerCase() === ".css") {
        const result = cssAnalysis(source, rel, config, options.fix);
        if (result.fixed && options.dryRun) {
          fixed += result.fixed;
          findings.push(...result.findings);
        } else if (result.fixed) {
          if ((await readFile(path, "utf8")) !== source)
            throw new Error("File changed during scan; no write performed.");
          const tmp = join(dirname(path), ".antislop-" + randomUUID() + ".tmp");
          try {
            await writeFile(tmp, result.output, {
              mode: st.mode & 0o777,
              flag: "wx",
            });
            await rename(tmp, path);
          } finally {
            await unlink(tmp).catch(() => {});
          }
          fixed += result.fixed;
          findings.push(...cssAnalysis(result.output, rel, config).findings);
        } else findings.push(...result.findings);
      } else if (/\.html?$/i.test(name))
        findings.push(...htmlAnalysis(source, rel, config));
      else findings.push(...jsxAnalysis(source, rel, config));
    } catch (error) {
      emit(config, findings, "parser/error", {
        file: rel,
        message: (error as Error).message,
        suggestion: "Check file permissions, syntax, and concurrent changes.",
      });
    }
  };
  await walk(absolute);
  if (!inspected) skipped.push("No supported source files found.");
  return {
    ...report(
      options.fix ? "fix" : "scan",
      absolute,
      inspected,
      findings,
      skipped,
      options.fix ? fixed : undefined,
    ),
    ...(options.dryRun ? { dryRun: true } : {}),
  };
}
