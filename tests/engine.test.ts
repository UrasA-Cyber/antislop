import { describe, expect, it } from "vitest";
import { cssAnalysis } from "../src/css.js";
import { jsxAnalysis } from "../src/jsx.js";
import { contrast, parseColor, vivid } from "../src/colors.js";
import { validateConfig, defaults } from "../src/config.js";
const css = (s: string, fix = false) =>
  cssAnalysis(s, "test.css", defaults, fix);
describe("literal analysis", () => {
  it("computes black/white contrast exactly", () =>
    expect(contrast([0, 0, 0], [255, 255, 255])).toBe(21));
  it("parses supported colors and rejects translucent ones", () => {
    expect(parseColor("#abc")).toEqual([170, 187, 204]);
    expect(parseColor("rgb(12, 34, 56)")).toEqual([12, 34, 56]);
    expect(parseColor("rgba(0,0,0,0.5)")).toBeUndefined();
    expect(parseColor("#ffffff80")).toBeUndefined();
    expect(vivid([255, 0, 255], 0.9)).toBe(true);
    expect(vivid([240, 240, 240], 0.9)).toBe(false);
  });
  it("reports real line numbers, not random scores", () => {
    const r = css("a {\n color: #777; background: #888;\n}");
    expect(r.findings).toContainEqual(
      expect.objectContaining({
        rule: "a11y/contrast",
        line: 2,
        severity: "error",
      }),
    );
    expect(css("a {color:#777;background:#fff}").findings).toEqual([]);
  });
  it("finds gradients, glow and high saturation", () => {
    const r = css(
      "a { background:linear-gradient(#ff00ff,#00ffff),radial-gradient(#fff,#000); box-shadow:0 0 24px #ff00ff; }",
    );
    expect(r.findings.map((x) => x.rule)).toEqual(
      expect.arrayContaining(["color/neon", "effect/gradient", "effect/glow"]),
    );
  });
  it("emits one neon finding per declaration listing every vivid color", () => {
    const r = css("a { background:linear-gradient(#ff00ff,#00ffff); }");
    const neon = r.findings.filter((f) => f.rule === "color/neon");
    expect(neon).toHaveLength(1);
    expect(neon[0]?.message).toBe(
      "Bright saturated colors in background: rgb(255,0,255), rgb(0,255,255)",
    );
  });
  it("recognizes reduced-motion no-preference guards", () => {
    expect(
      css(
        "@media(prefers-reduced-motion: no-preference){a{animation:pulse 1s infinite}}",
      ).findings,
    ).toEqual([]);
    expect(css("a{animation:pulse 1s infinite}").findings[0]?.rule).toBe(
      "motion/infinite",
    );
  });
  it("does not relax parser errors by guessing", () =>
    expect(css("a{").findings[0]?.rule).toBe("parser/error"));
  it("removes only adjacent exact duplicates; preserves fallbacks and comments", () => {
    const source =
      "a{display:-webkit-box;display:flex;color:red;color:red;/*keep*/color:red;color:red!important}";
    const r = css(source, true);
    expect(r.fixed).toBe(1);
    expect(r.output).toBe(
      "a{display:-webkit-box;display:flex;color:red;/*keep*/color:red;color:red!important}",
    );
    expect(css(r.output, true).fixed).toBe(0);
  });
  it("honors rule switches and thresholds", () => {
    const cfg = validateConfig({
      rules: {
        "color/neon": "off",
        "shape/radius": { severity: "error", threshold: 40 },
      },
    });
    expect(
      cssAnalysis("a{color:#ff00ff;border-radius:35px}", "x", cfg).findings,
    ).toEqual([]);
    expect(
      cssAnalysis("a{border-radius:45px}", "x", cfg).findings[0]?.severity,
    ).toBe("error");
  });
  it("rejects invalid settings", () => {
    expect(() => validateConfig({ rules: { "fake/rule": "off" } })).toThrow();
    expect(() =>
      validateConfig({ rules: { "color/neon": { threshold: 2 } } }),
    ).toThrow();
    expect(() =>
      validateConfig({ rules: { "a11y/contrast": { threshold: 2 } } }),
    ).toThrow();
  });
});
describe("AST analysis", () => {
  it("finds static classes and string inline CSS", () => {
    const results = jsxAnalysis(
      'const A=()=> <div className="rounded-3xl bg-gradient-to-r animate-pulse" style={{boxShadow:"0 0 40px #ff00ff"}}/>',
      "A.tsx",
      defaults,
    );
    expect(results.map((x) => x.rule)).toEqual(
      expect.arrayContaining(["jsx/utility-effects", "effect/glow"]),
    );
  });
  it("ignores comments, arbitrary strings and dynamic expressions", () => {
    const s =
      '// <div className="rounded-3xl bg-gradient-to-r animate-pulse"/>\nconst x = "rounded-3xl bg-gradient-to-r animate-pulse"; const A=()=> <div className={x}/>';
    expect(jsxAnalysis(s, "A.tsx", defaults)).toEqual([]);
  });
  it("reports parse failures", () =>
    expect(jsxAnalysis("const =", "A.tsx", defaults)[0]?.rule).toBe(
      "parser/error",
    ));
});
describe("aggregate rule coverage", () => {
  it("counts distinct palette, font stacks and spacing values using configuration", () => {
    const cfg = validateConfig({
      rules: {
        "color/palette": { threshold: 2 },
        "type/families": { threshold: 1 },
        "layout/spacing": { threshold: 2 },
      },
    });
    const r = cssAnalysis(
      "a{color:#123;background:#234;border:1px solid #345;font-family:serif;padding:4px 8px} b{font-family:monospace;gap:12px}",
      "x.css",
      cfg,
    );
    expect(r.findings.map((f) => f.rule)).toEqual(
      expect.arrayContaining([
        "color/palette",
        "type/families",
        "layout/spacing",
      ]),
    );
  });
  it("does not remove duplicate declarations when the rule is disabled", () => {
    const r = cssAnalysis(
      "a{color:red;color:red}",
      "x.css",
      validateConfig({ rules: { "css/duplicate": "off" } }),
      true,
    );
    expect(r.fixed).toBe(0);
    expect(r.output).toBe("a{color:red;color:red}");
  });
});
