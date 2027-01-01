import { expect, it } from "vitest";
import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { resolve, join } from "node:path";
import { mkdtemp, writeFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { createServer } from "node:http";
import { audit } from "../src/audit.js";
import { htmlReport } from "../src/reporting.js";
import { report } from "../src/types.js";
import { composePrompt, tokenPreset } from "../src/studio.js";
it("real axe-core detects unlabeled button, captures actual screenshot and handles dark preference", async () => {
  const server = createServer((req, res) => {
    res.setHeader("content-type", "text/html");
    res.end(
      '<!doctype html><html lang="en"><head><title>Sample</title></head><body><main><h1>Sample</h1><button id="missing"></button><p>Content</p></main></body></html>',
    );
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const address = server.address();
  if (!address || typeof address === "string") throw Error();
  const dir = await mkdtemp(join(tmpdir(), "antislop-shots-"));
  try {
    const result = await audit("http://127.0.0.1:" + address.port, {
      viewports: [{ width: 390, height: 844 }],
      screenshotDir: dir,
      colorScheme: "dark",
    });
    expect(
      result.findings.some(
        (f) => f.rule === "a11y/axe" && f.message.includes("button-name"),
      ),
    ).toBe(true);
    expect((await stat(join(dir, "390x844.png"))).size).toBeGreaterThan(0);
  } finally {
    await rm(dir, { recursive: true, force: true });
    await new Promise<void>((r) => server.close(() => r()));
  }
}, 45000);
it("HTML report filters real findings and does not execute malicious strings", async () => {
  const dir = await mkdtemp(join(tmpdir(), "antislop-html-"));
  const browser = await chromium.launch({
    executablePath: process.env.ANTISLOP_CHROMIUM_PATH,
  });
  try {
    const path = join(dir, "report.html");
    await writeFile(
      path,
      htmlReport(
        report(
          "scan",
          "test",
          1,
          [
            {
              rule: "a11y/contrast",
              severity: "error",
              file: "x.css",
              message: "Low contrast",
              suggestion: "Fix",
            },
            {
              rule: "effect/glow",
              severity: "warn",
              file: "y.css",
              message: "</script><script>window.bad=1</script>",
              suggestion: "Review",
            },
          ],
          [],
        ),
      ),
    );
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
    });
    await page.goto(pathToFileURL(path).href);
    expect(await page.locator(".finding").count()).toBe(2);
    await page.locator("#severity").selectOption("error");
    expect(await page.locator(".finding").count()).toBe(1);
    expect(await page.evaluate(() => (window as any).bad)).toBeUndefined();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  } finally {
    await browser.close();
    await rm(dir, { recursive: true, force: true });
  }
}, 45000);
it("offline visual studio agrees with CLI on tokens, contrast and custom prompt", async () => {
  const browser = await chromium.launch({
    executablePath: process.env.ANTISLOP_CHROMIUM_PATH,
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
    });
    await page.goto(pathToFileURL(resolve("library/studio.html")).href);
    expect(await page.locator("#tokens").textContent()).toBe(
      tokenPreset("saas").css,
    );
    await page.locator("#foreground").fill("#000000");
    await page.locator("#background").fill("#ffffff");
    expect(await page.locator("#contrastResult strong").textContent()).toBe(
      "21.00:1",
    );
    await page.locator("#project").fill("Test project");
    await page.locator("#audience").fill("Developers");
    await page.locator("#task").fill("Review design");
    await page.locator("#templates").selectOption("saas-landing");
    await page
      .getByRole("button", { name: "Compose prompt", exact: true })
      .click();
    expect(await page.locator("#composed").textContent()).toBe(
      await composePrompt({
        project: "Test project",
        audience: "Developers",
        task: "Review design",
        templates: ["saas-landing"],
      }),
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  } finally {
    await browser.close();
  }
}, 45000);
