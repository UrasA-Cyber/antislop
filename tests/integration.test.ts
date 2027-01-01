import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  mkdtemp,
  mkdir,
  writeFile,
  readFile,
  rm,
  symlink,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { scan, confinedPath } from "../src/scan.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
let temp: string;
// Creating symlinks on Windows needs Developer Mode or elevation; probe once
// so the symlink-specific test skips instead of failing with EPERM.
async function canCreateSymlinks(): Promise<boolean> {
  const probe = await mkdtemp(join(tmpdir(), "antislop-symlink-probe-"));
  try {
    await symlink(join(probe, "missing"), join(probe, "link"));
    return true;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "EPERM" || code === "EACCES" || code === "ENOSYS")
      return false;
    throw error;
  } finally {
    await rm(probe, { recursive: true, force: true });
  }
}
const symlinksAvailable = await canCreateSymlinks();
beforeAll(async () => {
  temp = await mkdtemp(join(tmpdir(), "antislop-test-"));
});
afterAll(async () => {
  await rm(temp, { recursive: true, force: true });
});
describe("scanner and CLI", () => {
  it("detects issues in the noisy fixture but not in the quiet fixture", async () => {
    const noisy = await scan("examples/slop"),
      clean = await scan("examples/clean");
    expect(noisy.counts.error).toBeGreaterThan(0);
    expect(noisy.counts.warn).toBeGreaterThan(0);
    expect(clean.findings).toEqual([]);
    expect(await scan("examples/slop")).toEqual(noisy);
  });
  it("scans, ignores, and applies idempotent safe edits", async () => {
    const root = join(temp, "project");
    await mkdir(root);
    await mkdir(join(root, "vendor"));
    await mkdir(join(root, "ignored"));
    await writeFile(join(root, "x.css"), "a{color:red;color:red}");
    await writeFile(join(root, "vendor", "bad.css"), "bad{");
    await writeFile(join(root, "ignored", "bad.css"), "bad{");
    await writeFile(
      join(root, "antislop.config.json"),
      JSON.stringify({ ignore: ["ignored/**"] }),
    );
    const first = await scan(root, { fix: true });
    expect(first.fixed).toBe(1);
    expect(first.inspected).toBe(1);
    expect(await readFile(join(root, "x.css"), "utf8")).toBe("a{color:red}");
    expect((await scan(root, { fix: true })).fixed).toBe(0);
  });
  it.skipIf(!symlinksAvailable)(
    "skips symbolic links without following them",
    async () => {
      const root = join(temp, "symlinked");
      await mkdir(root);
      await writeFile(join(root, "x.css"), "a{color:red;color:red}");
      await symlink(join(temp, "does-not-exist"), join(root, "outside.css"));
      const result = await scan(root, { fix: true });
      expect(result.inspected).toBe(1);
      expect(result.fixed).toBe(1);
      expect(result.skipped).toContain("outside.css: symbolic link");
    },
  );
  it("rejects paths outside the MCP workspace", async () => {
    const root = join(temp, "project");
    await expect(confinedPath(root, "..")).rejects.toThrow("inside");
  });
  it("CLI emits machine-readable JSON with a failing exit code", () => {
    const p = spawnSync(
      process.execPath,
      ["dist/cli.js", "scan", "examples/slop", "--format", "json"],
      { encoding: "utf8" },
    );
    expect(p.status).toBe(1);
    expect(JSON.parse(p.stdout).counts.error).toBeGreaterThan(0);
    const pass = spawnSync(
      process.execPath,
      ["dist/cli.js", "scan", "examples/clean"],
      { encoding: "utf8" },
    );
    expect(pass.status).toBe(0);
    const bad = spawnSync(
      process.execPath,
      ["dist/cli.js", "scan", "examples/clean", "--format", "bad"],
      { encoding: "utf8" },
    );
    expect(bad.status).toBe(2);
    expect(
      spawnSync(process.execPath, ["dist/cli.js", "not-a-command"]).status,
    ).toBe(2);
    expect(spawnSync(process.execPath, ["dist/cli.js", "--help"]).status).toBe(
      0,
    );
  });
  it("MCP performs a real stdio handshake, lists and calls tools", async () => {
    const client = new Client({ name: "antislop-test", version: "1.0.0" });
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [resolve("dist/mcp.js"), resolve("examples")],
    });
    try {
      await client.connect(transport);
      const list = await client.listTools();
      expect(list.tools.map((t) => t.name)).toEqual(
        expect.arrayContaining(["scan_ui", "list_rules"]),
      );
      const result = await client.callTool({
        name: "scan_ui",
        arguments: { path: "slop" },
      });
      expect(result.isError).not.toBe(true);
      const content = result.content as { type: string; text: string }[];
      expect(JSON.parse(content[0]!.text).counts.warn).toBeGreaterThan(0);
      const bad = await client.callTool({
        name: "scan_ui",
        arguments: { path: ".." },
      });
      expect(bad.isError).toBe(true);
    } finally {
      await client.close();
    }
  }, 15000);
});
