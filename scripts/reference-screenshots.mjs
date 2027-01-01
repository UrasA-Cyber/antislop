import { chromium } from "playwright";
import { mkdir, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const source = new URL("../references/demos/", import.meta.url),
  dest = new URL("../references/images/", import.meta.url);
await mkdir(dest, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.ANTISLOP_CHROMIUM_PATH,
});
try {
  for (const name of (await readdir(source))
    .filter((n) => n.endsWith(".html"))
    .sort()) {
    const page = await browser.newPage({
      viewport: { width: 1100, height: 720 },
      reducedMotion: "reduce",
    });
    await page.goto(new URL(name, source).href);
    await page.screenshot({
      path: fileURLToPath(new URL(name.replace(".html", ".png"), dest)),
      fullPage: true,
      animations: "disabled",
    });
    await page.close();
  }
} finally {
  await browser.close();
}
