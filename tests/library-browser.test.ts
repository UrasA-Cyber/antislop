import { expect, it } from "vitest";
import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

it("offline library filters, copies, selects resources and previews original images", async () => {
  const browser = await chromium.launch({
    executablePath: process.env.ANTISLOP_CHROMIUM_PATH,
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 800 },
    });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    // Observe actual copy payload without touching the user's system clipboard.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async (text: string) => {
            (window as any).__copied = text;
          },
        },
      });
    });
    await page.goto(pathToFileURL(resolve("library/index.html")).href);
    expect(await page.locator("#count").textContent()).toBe(
      "84 matching entries",
    );
    await page.locator("#query").fill("saas landing");
    expect(await page.locator("#count").textContent()).toBe("1 matching entry");
    await page
      .getByRole("button", { name: "Copy prompt", exact: true })
      .click();
    expect(await page.locator("#status").textContent()).toBe(
      "Copied to clipboard.",
    );
    expect(await page.evaluate(() => (window as any).__copied)).toContain(
      "Build a landing page",
    );
    await page.locator("#query").fill("");
    await page.locator("#kind").selectOption("reference");
    expect(await page.locator("#count").textContent()).toBe(
      "8 matching entries",
    );
    await page.getByRole("button", { name: /Technical dark/ }).click();
    expect(
      await page
        .locator("#detail img")
        .evaluate(
          (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
        ),
    ).toBe(true);
    expect(
      await page.getByRole("link", { name: "Open demo" }).getAttribute("href"),
    ).toContain("technical.html");
    await page.setViewportSize({ width: 390, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    expect(errors).toEqual([]);
  } finally {
    await browser.close();
  }
}, 45000);
it("original demos render without horizontal overflow at desktop and mobile", async () => {
  const browser = await chromium.launch({
    executablePath: process.env.ANTISLOP_CHROMIUM_PATH,
  });
  try {
    const page = await browser.newPage();
    for (const width of [390, 1100]) {
      await page.setViewportSize({ width, height: 844 });
      for (const id of [
        "swiss",
        "saas",
        "editorial",
        "technical",
        "modular",
        "retail",
      ]) {
        await page.goto(
          pathToFileURL(resolve("references/demos", id + ".html")).href,
        );
        expect(await page.locator("h1").count()).toBe(1);
        if (["swiss", "editorial", "retail"].includes(id)) {
          const photo = page.locator("figure img");
          expect(await photo.count()).toBe(1);
          expect(
            await photo.evaluate(
              (img: HTMLImageElement) =>
                img.complete &&
                img.naturalWidth === 1200 &&
                img.naturalHeight === 900 &&
                img.alt.trim().length > 0 &&
                img.currentSrc.startsWith("file:"),
            ),
            id + " local photograph",
          ).toBe(true);
        }
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
          id + " at " + width,
        ).toBe(true);
      }
    }
  } finally {
    await browser.close();
  }
}, 45000);
