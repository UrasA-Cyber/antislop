import { parse } from "@babel/parser";
import { emit, option, type Config, type Finding } from "./types.js";
import { cssAnalysis } from "./css.js";
import { inspectAttributes } from "./markup.js";
export function jsxAnalysis(
  source: string,
  file: string,
  config: Config,
): Finding[] {
  const findings: Finding[] = [];
  let ast;
  try {
    ast = parse(source, {
      sourceType: "unambiguous",
      plugins: [
        ...(/\.tsx?$/.test(file) ? ["typescript" as const] : []),
        ...(/\.(jsx|tsx|js)$/.test(file) ? ["jsx" as const] : []),
      ],
    });
  } catch (error) {
    const e = error as Error & { loc?: { line: number; column: number } };
    emit(config, findings, "parser/error", {
      file,
      line: e.loc?.line,
      column: (e.loc?.column ?? 0) + 1,
      message: e.message,
      suggestion: "Correct the JavaScript/TypeScript syntax.",
    });
    return findings;
  }
  const walk = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    const n = node as Record<string, any>;
    if (
      n.type === "JSXElement" &&
      n.openingElement?.name?.type === "JSXIdentifier" &&
      /^[a-z]/.test(n.openingElement.name.name) &&
      !n.openingElement.attributes.some(
        (a: any) => a.type === "JSXSpreadAttribute",
      )
    ) {
      const attrs = new Map<string, string | undefined>();
      for (const a of n.openingElement.attributes) {
        if (a.type !== "JSXAttribute" || a.name.type !== "JSXIdentifier")
          continue;
        const expression = a.value?.expression;
        const value =
          a.value?.type === "StringLiteral"
            ? a.value.value
            : expression?.type === "NumericLiteral" ||
                expression?.type === "StringLiteral"
              ? String(expression.value)
              : undefined;
        attrs.set(a.name.name.toLowerCase(), value);
      }
      inspectAttributes(
        {
          tag: n.openingElement.name.name,
          attrs,
          potentiallyNamed: n.children.some((c: any) =>
            c.type === "JSXText"
              ? !!c.value.trim()
              : c.type !== "JSXExpressionContainer" ||
                c.expression.type !== "JSXEmptyExpression",
          ),
          location: {
            file,
            line: n.loc?.start.line,
            column: (n.loc?.start.column ?? 0) + 1,
          },
        },
        config,
        findings,
      );
    }
    if (n.type === "JSXAttribute") {
      const loc = {
        file,
        line: n.loc?.start.line,
        column: (n.loc?.start.column ?? 0) + 1,
      };
      if (n.name?.name === "className" || n.name?.name === "class") {
        const expr = n.value?.expression;
        const value =
          n.value?.type === "StringLiteral"
            ? n.value.value
            : expr?.type === "StringLiteral"
              ? expr.value
              : expr?.type === "TemplateLiteral" &&
                  expr.expressions.length === 0
                ? expr.quasis.map((q: any) => q.value.cooked).join("")
                : undefined;
        if (typeof value === "string") {
          const effects = [
            ...new Set(
              value
                .split(/\s+/)
                .filter((c) =>
                  /(?:^|:)(?:bg-gradient-|bg-linear-|bg-radial|bg-conic|shadow-(?:2xl|xl|\[)|backdrop-blur|blur-(?:lg|xl|2xl)|animate-(?:pulse|bounce|spin)|rounded-(?:2xl|3xl))/.test(
                    c,
                  ),
                ),
            ),
          ];
          if (effects.length >= option(config, "jsx/utility-effects").threshold)
            emit(config, findings, "jsx/utility-effects", {
              ...loc,
              message: "Decorative utility cluster: " + effects.join(", "),
              suggestion:
                "Review whether each effect supports the component's purpose.",
            });
        }
      }
      if (
        n.name?.name === "style" &&
        n.value?.expression?.type === "ObjectExpression"
      ) {
        for (const p of n.value.expression.properties) {
          if (
            p.type !== "ObjectProperty" ||
            p.computed ||
            !["Identifier", "StringLiteral"].includes(p.key.type) ||
            p.value.type !== "StringLiteral"
          )
            continue;
          const name = (p.key.name ?? p.key.value).replace(
            /[A-Z]/g,
            (c: string) => "-" + c.toLowerCase(),
          );
          if (!/^[a-z-]+$/.test(name) || /[;{}]/.test(p.value.value)) continue;
          const found = cssAnalysis(
            `x{${name}:${p.value.value}}`,
            file,
            config,
          ).findings;
          for (const f of found)
            if (f.rule !== "parser/error")
              findings.push({
                ...f,
                line: p.loc?.start.line,
                column: (p.loc?.start.column ?? 0) + 1,
                fixable: false,
              });
        }
      }
    }
    for (const [key, value] of Object.entries(n))
      if (
        ![
          "loc",
          "start",
          "end",
          "extra",
          "comments",
          "tokens",
          "leadingComments",
          "trailingComments",
          "innerComments",
        ].includes(key)
      )
        walk(value);
  };
  walk(ast);
  return findings;
}
