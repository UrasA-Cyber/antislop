import { readFile, stat } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { rules, type Config, type RuleId, type Severity } from "./types.js";
export const defaults: Config = { ignore: [], rules: {} };
const levels = new Set(["off", "info", "warn", "error"]);
export function validateConfig(raw: unknown): Config {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw new Error("Config must be an object");
  const value = raw as Record<string, unknown>;
  for (const key of Object.keys(value))
    if (!["$schema", "ignore", "rules"].includes(key))
      throw new Error("Unknown config property: " + key);
  const ignore = value.ignore ?? [];
  if (
    !Array.isArray(ignore) ||
    !ignore.every((x) => typeof x === "string" && x.length > 0)
  )
    throw new Error("ignore must be an array of nonempty strings");
  const entries = value.rules ?? {};
  if (!entries || typeof entries !== "object" || Array.isArray(entries))
    throw new Error("rules must be an object");
  const result: Config = { ignore: [...ignore], rules: {} };
  for (const [id, setting] of Object.entries(entries)) {
    if (!Object.hasOwn(rules, id)) throw new Error("Unknown rule: " + id);
    const key = id as RuleId;
    if (typeof setting === "string" && levels.has(setting)) {
      result.rules[key] = setting as Severity;
      continue;
    }
    if (!setting || typeof setting !== "object" || Array.isArray(setting))
      throw new Error("Invalid rule: " + id);
    const { severity, threshold, ...rest } = setting;
    if (
      Object.keys(rest).length ||
      (severity !== undefined && !levels.has(severity))
    )
      throw new Error("Invalid severity/options: " + id);
    if (
      threshold !== undefined &&
      (!("threshold" in rules[key]) ||
        typeof threshold !== "number" ||
        !Number.isFinite(threshold) ||
        threshold <= 0 ||
        (key === "color/neon" && threshold > 1))
    )
      throw new Error("Invalid threshold: " + id);
    result.rules[key] = { severity, threshold };
  }
  return result;
}
export async function loadConfig(
  target: string,
  explicit?: string,
): Promise<Config> {
  const path = explicit
    ? resolve(explicit)
    : resolve(
        (await stat(target)).isDirectory() ? target : dirname(target),
        "antislop.config.json",
      );
  try {
    return validateConfig(JSON.parse(await readFile(path, "utf8")));
  } catch (error) {
    if (!explicit && (error as NodeJS.ErrnoException).code === "ENOENT")
      return { ignore: [], rules: {} };
    throw error;
  }
}
