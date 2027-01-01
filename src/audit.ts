import { chromium } from "playwright";
import axe from "axe-core";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { contrast, colorKey, parseColor, vivid } from "./colors.js";
import {
  emit,
  option,
  report,
  type Config,
  type Finding,
  type Report,
} from "./types.js";
import { defaults } from "./config.js";
export interface AuditOptions {
  config?: Config;
  viewports?: { width: number; height: number }[];
  executablePath?: string;
  timeout?: number;
  waitMs?: number;
  colorScheme?: "light" | "dark" | "no-preference";
  screenshotDir?: string;
}
export async function audit(
  url: string,
  opts: AuditOptions = {},
): Promise<Report> {
  const target = new URL(url);
  if (
    !["http:", "https:"].includes(target.protocol) ||
    target.username ||
    target.password
  )
    throw new Error(
      "Audit requires an HTTP(S) URL without embedded credentials.",
    );
  const config = opts.config ?? defaults,
    findings: Finding[] = [],
    skipped: string[] = [];
  const viewports = opts.viewports ?? [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ];
  if (
    !viewports.length ||
    viewports.length > 8 ||
    viewports.some(
      (v) =>
        !Number.isInteger(v.width) ||
        !Number.isInteger(v.height) ||
        v.width < 200 ||
        v.height < 200 ||
        v.width > 4096 ||
        v.height > 4096,
    )
  )
    throw new Error("Provide 1–8 viewports between 200 and 4096 pixels.");
  if (
    opts.waitMs !== undefined &&
    (!Number.isInteger(opts.waitMs) || opts.waitMs < 0 || opts.waitMs > 10000)
  )
    throw new Error("waitMs must be 0–10000");
  if (
    opts.colorScheme !== undefined &&
    !["light", "dark", "no-preference"].includes(opts.colorScheme)
  )
    throw new Error("Invalid color scheme");
  if (opts.screenshotDir)
    await mkdir(resolve(opts.screenshotDir), { recursive: true });
  const browser = await chromium.launch({
    executablePath: opts.executablePath ?? process.env.ANTISLOP_CHROMIUM_PATH,
    headless: true,
  });
  let inspected = 0;
  try {
    for (const viewport of viewports) {
      const label = viewport.width + "x" + viewport.height;
      const context = await browser.newContext({
        viewport,
        reducedMotion: "no-preference",
        colorScheme: opts.colorScheme,
        acceptDownloads: false,
        serviceWorkers: "block",
      });
      try {
        const page = await context.newPage();
        await context.route("**/*", (route) => {
          const protocol = new URL(route.request().url()).protocol;
          return ["http:", "https:", "data:", "blob:"].includes(protocol)
            ? route.continue()
            : route.abort();
        });
        const response = await page.goto(target.href, {
          waitUntil: "domcontentloaded",
          timeout: opts.timeout ?? 30000,
        });
        if (!response || !response.ok())
          throw new Error(
            "Navigation failed: HTTP " + (response?.status() ?? "unknown"),
          );
        await page.evaluate(() =>
          Promise.race([
            document.fonts.ready,
            new Promise((resolve) => setTimeout(resolve, 1500)),
          ]),
        );
        if (opts.waitMs) await page.waitForTimeout(opts.waitMs);
        if (opts.screenshotDir)
          await writeFile(
            resolve(opts.screenshotDir, label + ".png"),
            await page.screenshot({ animations: "disabled" }),
            { flag: "wx" },
          );
        if (option(config, "a11y/axe").severity !== "off") {
          try {
            await page.evaluate((source) => {
              (0, eval)(source);
            }, axe.source);
            const results = await page.evaluate(async () => {
              const runtime = (window as unknown as { axe: typeof axe }).axe;
              const result = await runtime.run(document, {
                runOnly: {
                  type: "tag",
                  values: [
                    "wcag2a",
                    "wcag2aa",
                    "wcag21a",
                    "wcag21aa",
                    "wcag22aa",
                  ],
                },
                rules: { "color-contrast": { enabled: false } },
              });
              return result.violations.map((v) => ({
                id: v.id,
                help: v.help,
                helpUrl: v.helpUrl,
                impact: v.impact,
                nodes: v.nodes.map((n) => ({
                  target: n.target,
                  failureSummary: n.failureSummary,
                })),
              }));
            });
            for (const violation of results) {
              for (const node of violation.nodes.slice(0, 100))
                emit(config, findings, "a11y/axe", {
                  file: target.href,
                  viewport: label,
                  selector: node.target
                    .map((t) => (typeof t === "string" ? t : JSON.stringify(t)))
                    .join(" > "),
                  message: `axe ${violation.id} (${violation.impact ?? "unspecified"}): ${violation.help}`,
                  suggestion: `${node.failureSummary ?? violation.help} — ${violation.helpUrl}`,
                });
              if (violation.nodes.length > 100)
                skipped.push(
                  label +
                    ": axe " +
                    violation.id +
                    " limited to 100 reported nodes.",
                );
            }
          } catch (error) {
            skipped.push(
              label +
                ": axe accessibility checks unavailable: " +
                (error as Error).message,
            );
          }
        }
        const snapshot = await page.evaluate(() => {
          const all = Array.from(
            document.querySelectorAll<HTMLElement>("body, body *"),
          );
          const elements = all.slice(0, 5000);
          const rows: {
            selector: string;
            fg: string;
            bg: string | null;
            directText: boolean;
            size: number;
            weight: number;
            gradient: boolean;
            glow: string;
            radius: number;
            font: string;
            infinite: boolean;
          }[] = [];
          const opaque = (color: string) => /^rgb\(/.test(color);
          const transparent = (color: string) =>
            color === "transparent" ||
            /^rgba\(\s*0,\s*0,\s*0,\s*0\s*\)$/.test(color);
          for (const el of elements) {
            const s = getComputedStyle(el),
              rect = el.getBoundingClientRect();
            if (
              rect.width <= 0 ||
              rect.height <= 0 ||
              s.visibility !== "visible" ||
              s.display === "none"
            )
              continue;
            let bg: string | null = null,
              uncertain = false,
              hidden = false;
            for (let p: Element | null = el; p; p = p.parentElement) {
              const a = getComputedStyle(p);
              if (Number(a.opacity) === 0) {
                hidden = true;
                break;
              }
              if (
                Number(a.opacity) < 1 ||
                a.mixBlendMode !== "normal" ||
                a.filter !== "none"
              )
                uncertain = true;
              if (bg === null && !uncertain) {
                if (a.backgroundImage !== "none") uncertain = true;
                else if (opaque(a.backgroundColor)) bg = a.backgroundColor;
                else if (!transparent(a.backgroundColor)) uncertain = true;
              }
            }
            if (hidden) continue;
            if (uncertain) bg = null;
            else if (bg === null) bg = "rgb(255, 255, 255)";
            const path =
              el.id &&
              document.querySelectorAll("#" + CSS.escape(el.id)).length === 1
                ? "#" + CSS.escape(el.id)
                : (() => {
                    const parts: string[] = [];
                    for (let p: Element | null = el; p; p = p.parentElement) {
                      const tag = p.tagName.toLowerCase();
                      const same = p.parentElement
                        ? Array.from(p.parentElement.children).filter(
                            (x) => x.tagName === p!.tagName,
                          )
                        : [p];
                      parts.unshift(
                        tag +
                          (same.length > 1
                            ? ":nth-of-type(" + (same.indexOf(p) + 1) + ")"
                            : ""),
                      );
                      if (
                        p.id &&
                        document.querySelectorAll("#" + CSS.escape(p.id))
                          .length === 1
                      ) {
                        parts[0] = "#" + CSS.escape(p.id);
                        break;
                      }
                    }
                    return parts.join(" > ");
                  })();
            rows.push({
              selector: path,
              fg: s.color,
              bg,
              directText: Array.from(el.childNodes).some(
                (n) => n.nodeType === Node.TEXT_NODE && !!n.textContent?.trim(),
              ),
              size: parseFloat(s.fontSize),
              weight: parseFloat(s.fontWeight),
              gradient: /gradient\(/i.test(s.backgroundImage),
              glow: s.boxShadow,
              radius: /^\d+(?:\.\d+)?px$/.test(s.borderTopLeftRadius)
                ? parseFloat(s.borderTopLeftRadius)
                : 0,
              font: s.fontFamily,
              infinite:
                s.animationName !== "none" &&
                s.animationIterationCount
                  .split(",")
                  .some((s) => s.trim() === "infinite"),
            });
          }
          return {
            rows,
            truncated: all.length > elements.length,
            overflow: Math.max(
              0,
              document.documentElement.scrollWidth -
                document.documentElement.clientWidth,
            ),
          };
        });
        inspected += snapshot.rows.length;
        const base = { file: target.href, viewport: label };
        const colors = new Set<string>(),
          fonts = new Set<string>(),
          neons = new Set<string>();
        let gradients = 0,
          unknownContrast = 0;
        const infinite = snapshot.rows.filter((r) => r.infinite);
        // Check reduced-motion computed styles on the same elements.
        const motionSelectors: string[] = infinite.map((r) => r.selector);
        await page.emulateMedia({ reducedMotion: "reduce" });
        const stillInfinite = await page.evaluate(
          (selectors) =>
            selectors.filter((sel) => {
              try {
                const el = document.querySelector(sel);
                if (!el) return true;
                const s = getComputedStyle(el);
                return (
                  s.animationName !== "none" &&
                  s.animationIterationCount
                    .split(",")
                    .some((v) => v.trim() === "infinite") &&
                  s.animationDuration.split(",").some((v) => parseFloat(v) > 0)
                );
              } catch {
                return true;
              }
            }),
          motionSelectors,
        );
        for (const r of snapshot.rows) {
          if (r.gradient) gradients++;
          if (r.directText) fonts.add(r.font);
          const fg = parseColor(r.fg),
            bg = r.bg ? parseColor(r.bg) : undefined;
          for (const c of [r.directText ? fg : undefined, bg])
            if (c) {
              const key = colorKey(c);
              colors.add(key);
              if (
                !neons.has(key) &&
                vivid(c, option(config, "color/neon").threshold)
              ) {
                neons.add(key);
                emit(config, findings, "color/neon", {
                  ...base,
                  selector: r.selector,
                  message: "Bright saturated rendered color: rgb(" + key + ")",
                  suggestion: "Review whether this accent is intentional.",
                });
              }
            }
          if (r.directText) {
            if (
              r.size > 0 &&
              r.size < option(config, "type/tiny-text").threshold
            )
              emit(config, findings, "type/tiny-text", {
                ...base,
                selector: r.selector,
                message: "Small computed text: " + r.size + "px.",
                suggestion:
                  "Review readability; this is a design advisory, not a WCAG font-size rule.",
              });
            if (fg && bg) {
              const ratio = contrast(fg, bg),
                minimum =
                  r.size >= 24 || (r.size >= 18.66 && r.weight >= 700)
                    ? 3
                    : 4.5;
              if (ratio < minimum)
                emit(config, findings, "a11y/contrast", {
                  ...base,
                  selector: r.selector,
                  message: `Rendered contrast ${ratio.toFixed(2)}:1; expected at least ${minimum}:1.`,
                  suggestion: "Adjust foreground or background color.",
                });
            } else unknownContrast++;
          }
          const shadow = r.glow.replace(/rgba?\([^)]*\)/g, "");
          if (
            shadow
              .split(",")
              .some(
                (layer) =>
                  /^\s*0px\s+0px\s+(\d+(?:\.\d+)?)px/.test(layer) &&
                  Number(
                    /^\s*0px\s+0px\s+(\d+(?:\.\d+)?)px/.exec(layer)?.[1],
                  ) >= option(config, "effect/glow").threshold,
              )
          )
            emit(config, findings, "effect/glow", {
              ...base,
              selector: r.selector,
              message: "Large rendered unoffset shadow.",
              suggestion: "Review whether glow is necessary.",
            });
          if (
            r.radius >= option(config, "shape/radius").threshold &&
            r.radius < 100
          )
            emit(config, findings, "shape/radius", {
              ...base,
              selector: r.selector,
              message: `Computed top-left radius: ${r.radius}px.`,
              suggestion: "Review component radius consistency.",
            });
        }
        for (const selector of new Set(stillInfinite))
          emit(config, findings, "motion/infinite", {
            ...base,
            selector,
            message: "Infinite motion persists with reduced-motion preference.",
            suggestion:
              "Disable or replace the animation for reduced-motion users.",
          });
        if (gradients > option(config, "effect/gradient").threshold)
          emit(config, findings, "effect/gradient", {
            ...base,
            message: `${gradients} visible elements have gradient backgrounds.`,
            suggestion:
              "Reduce competing decorative surfaces where appropriate.",
          });
        if (colors.size > option(config, "color/palette").threshold)
          emit(config, findings, "color/palette", {
            ...base,
            message: `${colors.size} distinct resolved colors.`,
            suggestion: "Review design token consistency.",
          });
        if (fonts.size > option(config, "type/families").threshold)
          emit(config, findings, "type/families", {
            ...base,
            message: `${fonts.size} font stacks on visible text.`,
            suggestion: "Review typography consistency.",
          });
        if (snapshot.overflow > option(config, "a11y/overflow").threshold)
          emit(config, findings, "a11y/overflow", {
            ...base,
            message: `Document overflows horizontally by ${snapshot.overflow}px.`,
            suggestion:
              "Inspect fixed widths, long text and responsive containers.",
          });
        if (unknownContrast)
          skipped.push(
            label +
              ": " +
              unknownContrast +
              " text elements with unsupported/uncertain contrast.",
          );
        if (snapshot.truncated)
          skipped.push(label + ": element limit reached (5000).");
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
  return report("audit", target.href, inspected, findings, skipped);
}
