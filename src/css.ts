import postcss, { type Declaration, type Root } from "postcss";
import {
  contrast,
  vivid,
  parseColor,
  literalColors,
  colorKey,
} from "./colors.js";
import { emit, option, type Config, type Finding } from "./types.js";
export function cssAnalysis(
  source: string,
  file: string,
  config: Config,
  fix = false,
): { findings: Finding[]; output: string; fixed: number } {
  const findings: Finding[] = [];
  let root: Root;
  try {
    root = postcss.parse(source, { from: file });
  } catch (error) {
    const e = error as Error & { line?: number; column?: number };
    emit(config, findings, "parser/error", {
      file,
      line: e.line,
      column: e.column,
      message: e.message,
      suggestion: "Correct the CSS syntax.",
    });
    return { findings, output: source, fixed: 0 };
  }
  let fixed = 0,
    gradients = 0;
  const palette = new Set<string>(),
    fonts = new Set<string>(),
    spacing = new Set<string>();
  const at = (d: Declaration) => ({
    file,
    line: d.source?.start?.line,
    column: d.source?.start?.column,
  });
  root.walkDecls((d) => {
    const p = d.prop.toLowerCase(),
      v = d.value;
    if (
      p.startsWith("--") ||
      /color|background|shadow|border|outline|fill|stroke/.test(p)
    ) {
      const colors = literalColors(v);
      for (const c of colors) palette.add(colorKey(c));
      const neon = colors.filter((c) =>
        vivid(c, option(config, "color/neon").threshold),
      );
      // One finding per declaration; stacked gradients can hold several vivid
      // color stops, and repeating the same evidence once per stop is noise.
      if (neon.length)
        emit(config, findings, "color/neon", {
          ...at(d),
          message: `${neon.length > 1 ? "Bright saturated colors" : "Bright saturated color"} in ${p}: ${neon.map((c) => `rgb(${colorKey(c)})`).join(", ")}`,
          suggestion:
            "Check whether this accent is deliberate; consider a less saturated token.",
        });
    }
    if (/^(background|background-image)$/.test(p)) {
      const n = (v.match(/(?:linear|radial|conic)-gradient\(/gi) ?? []).length;
      gradients += n;
      if (n > 1)
        emit(config, findings, "effect/gradient", {
          ...at(d),
          message: `${n} stacked gradients.`,
          suggestion: "Prefer a single purposeful surface treatment.",
        });
    }
    if (p === "box-shadow" || p === "text-shadow") {
      const withoutColors = v.replace(/rgba?\([^)]*\)|#[\da-f]{3,8}\b/gi, "");
      if (
        withoutColors.split(",").some((layer) => {
          const lengths = [
            ...layer.matchAll(/(?:^|\s)(-?\d+(?:\.\d+)?)(?:px|(?=\s|$))/g),
          ].map((m) => Number(m[1]));
          return (
            lengths.length >= 3 &&
            lengths[0] === 0 &&
            lengths[1] === 0 &&
            lengths[2]! >= option(config, "effect/glow").threshold
          );
        })
      )
        emit(config, findings, "effect/glow", {
          ...at(d),
          message: `Large unoffset shadow: ${v}`,
          suggestion: "Check if a simpler elevation shadow is clearer.",
        });
    }
    if (
      p === "border-radius" &&
      /^\d+(?:\.\d+)?px$/.test(v) &&
      parseFloat(v) >= option(config, "shape/radius").threshold &&
      parseFloat(v) < 100
    )
      emit(config, findings, "shape/radius", {
        ...at(d),
        message: `Large radius: ${v}`,
        suggestion:
          "Use a consistent corner-radius scale; keep intentionally rounded components.",
      });
    if (
      (p === "animation" || p === "animation-iteration-count") &&
      /\binfinite\b/.test(v)
    ) {
      let parent = d.parent;
      let reduced = false;
      while (parent) {
        if (
          parent.type === "atrule" &&
          /prefers-reduced-motion\s*:\s*no-preference/.test(parent.params)
        )
          reduced = true;
        if (parent.type === "root") break;
        parent = parent.parent;
      }
      if (!reduced)
        emit(config, findings, "motion/infinite", {
          ...at(d),
          message: "Infinite animation declared.",
          suggestion:
            "Verify prefers-reduced-motion support and provide a static alternative.",
        });
    }
    if (p === "font-family")
      fonts.add(v.toLowerCase().replace(/\s+/g, " ").trim());
    if (/^(margin|padding|gap|row-gap|column-gap)(-|$)/.test(p))
      for (const m of v.matchAll(/\b(\d+(?:\.\d+)?)px\b/g))
        if (Number(m[1]) > 0) spacing.add(m[1]!);
    if (
      p === "font-size" &&
      /^\d+(?:\.\d+)?px$/.test(v) &&
      parseFloat(v) < option(config, "type/tiny-text").threshold
    )
      emit(config, findings, "type/tiny-text", {
        ...at(d),
        message: "Small literal font size: " + v,
        suggestion:
          "Review readability at normal zoom; use readable role-based sizes.",
      });
    if (p === "backdrop-filter" || p === "-webkit-backdrop-filter") {
      const blur = /blur\(\s*(\d+(?:\.\d+)?)px\s*\)/.exec(v);
      if (blur && Number(blur[1]) >= option(config, "effect/blur").threshold)
        emit(config, findings, "effect/blur", {
          ...at(d),
          message: "Large backdrop blur: " + v,
          suggestion:
            "Verify performance and contrast; use only where purposeful.",
        });
    }
    const prev = d.prev();
    if (
      prev?.type === "decl" &&
      prev.prop === d.prop &&
      prev.value === d.value &&
      prev.important === d.important
    ) {
      emit(config, findings, "css/duplicate", {
        ...at(d),
        message: `Adjacent duplicate: ${p}: ${v}`,
        suggestion: "Remove the redundant declaration.",
        fixable: true,
      });
      if (fix && option(config, "css/duplicate").severity !== "off") {
        d.remove();
        fixed++;
      }
    }
  });
  root.walkRules((r) => {
    const declarations = r.nodes.filter(
      (n): n is Declaration => n.type === "decl",
    );
    const width = [...declarations].reverse().find((d) => d.prop === "width");
    if (
      width &&
      /^\d+(?:\.\d+)?px$/.test(width.value) &&
      parseFloat(width.value) >
        option(config, "layout/fixed-width").threshold &&
      !declarations.some(
        (d) =>
          d.prop === "max-width" && /%|vw|vmin|min\(|clamp\(/.test(d.value),
      )
    )
      emit(config, findings, "layout/fixed-width", {
        ...at(width),
        selector: r.selector,
        message: "Large fixed width: " + width.value,
        suggestion:
          "Check small viewports and add responsive constraints if needed.",
      });
    if (/:focus(?:-visible)?\b/.test(r.selector)) {
      const outline = [...declarations]
        .reverse()
        .find(
          (d) =>
            d.prop === "outline" ||
            d.prop === "outline-style" ||
            d.prop === "outline-width",
        );
      if (
        outline &&
        /^(?:none|0(?:px)?)(?:\s|$)/i.test(outline.value) &&
        !declarations.some(
          (d) =>
            /^(box-shadow|border|background|background-color)$/.test(d.prop) &&
            !/^(?:none|0|transparent)$/.test(d.value),
        )
      )
        emit(config, findings, "a11y/focus-outline", {
          ...at(outline),
          selector: r.selector,
          message:
            "Focus rule removes the outline without a same-rule replacement signal.",
          suggestion:
            "Provide a visible keyboard focus indicator; verify the cascade in a browser.",
        });
    }
    let fg: Declaration | undefined, bg: Declaration | undefined;
    for (const n of r.nodes) {
      if (n.type !== "decl") continue;
      if (n.prop === "color") fg = n;
      if (n.prop === "background" || n.prop === "background-color") bg = n;
    }
    if (fg && bg) {
      const a = parseColor(fg.value),
        b = parseColor(bg.value);
      if (a && b) {
        const ratio = contrast(a, b);
        if (ratio < 3)
          emit(config, findings, "a11y/contrast", {
            ...at(fg),
            selector: r.selector,
            message: `Literal foreground/background contrast ${ratio.toFixed(2)}:1 (below both AA thresholds).`,
            suggestion:
              "Increase contrast; confirm the actual rendered cascade with audit.",
          });
      }
    }
  });
  const aggregate = (
    id:
      "color/palette" | "effect/gradient" | "type/families" | "layout/spacing",
    n: number,
    what: string,
    suggestion: string,
  ) => {
    if (n > option(config, id).threshold)
      emit(config, findings, id, {
        file,
        message: `${n} distinct/total ${what} in this file.`,
        suggestion,
      });
  };
  aggregate(
    "color/palette",
    palette.size,
    "literal colors",
    "Consolidate into intentional design tokens.",
  );
  aggregate(
    "effect/gradient",
    gradients,
    "gradient functions",
    "Review whether gradients compete for attention.",
  );
  aggregate(
    "type/families",
    fonts.size,
    "font stacks",
    "Use a purposeful heading/body type system.",
  );
  aggregate(
    "layout/spacing",
    spacing.size,
    "pixel spacing values",
    "Consider a consistent spacing scale.",
  );
  return { findings, output: fixed ? root.toString() : source, fixed };
}
