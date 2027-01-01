import { createServer, type Server } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { audit } from "../src/audit.js";
let server: Server, url: string;
beforeAll(async () => {
  server = createServer(async (req, res) => {
    const match = /^\/(slop|clean)\/(index\.html|style\.css)$/.exec(
      req.url ?? "",
    );
    if (!match) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.setHeader(
      "Content-Type",
      match[2] === "style.css" ? "text/css" : "text/html",
    );
    res.end(await readFile(resolve("examples", match[1]!, match[2]!)));
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Server failed");
  url = "http://127.0.0.1:" + address.port;
});
afterAll(async () => {
  await new Promise<void>((r) => server.close(() => r()));
});
describe("real Chromium audit", () => {
  it("detects responsive overflow, contrast, glow and reduced-motion failures", async () => {
    const result = await audit(url + "/slop/index.html");
    expect(result.inspected).toBeGreaterThan(0);
    expect(result.findings.map((x) => x.rule)).toEqual(
      expect.arrayContaining([
        "a11y/overflow",
        "a11y/contrast",
        "effect/glow",
        "motion/infinite",
      ]),
    );
    expect(
      result.findings.find((x) => x.rule === "a11y/overflow")?.viewport,
    ).toBe("390x844");
    expect(result.skipped.some((x) => x.includes("uncertain contrast"))).toBe(
      true,
    );
  }, 45000);
  it("does not flag the clean responsive fixture", async () => {
    const result = await audit(url + "/clean/index.html");
    expect(result.findings).toEqual([]);
    expect(result.skipped).toEqual([]);
  }, 45000);
  it("rejects local file URLs", async () => {
    await expect(audit("file:///etc/passwd")).rejects.toThrow("HTTP(S)");
  });
});
