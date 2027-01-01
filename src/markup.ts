import { parse, type DefaultTreeAdapterMap } from "parse5";
import { cssAnalysis } from "./css.js";
import { emit, type Config, type Finding } from "./types.js";
type Node = DefaultTreeAdapterMap["node"];
export interface StaticAttributes {
  tag: string;
  attrs: Map<string, string | undefined>;
  potentiallyNamed?: boolean;
  location: { file: string; line?: number; column?: number };
}
export function inspectAttributes(
  input: StaticAttributes,
  config: Config,
  findings: Finding[],
) {
  const { tag, attrs, potentiallyNamed, location } = input;
  if (tag === "img" && !attrs.has("alt"))
    emit(config, findings, "a11y/image-alt", {
      ...location,
      message: "Image has no explicit alt attribute.",
      suggestion:
        'Provide meaningful alternative text, or alt="" for a decorative image.',
    });
  const tabindex = attrs.get("tabindex");
  if (
    tabindex !== undefined &&
    /^\+?\d+$/.test(tabindex) &&
    Number(tabindex) > 0
  )
    emit(config, findings, "a11y/positive-tabindex", {
      ...location,
      message: "Positive tabindex: " + tabindex,
      suggestion: "Use native DOM order and tabindex 0 or -1 where needed.",
    });
  if (
    (tag === "button" || (tag === "a" && attrs.has("href"))) &&
    !potentiallyNamed &&
    !attrs.has("aria-label") &&
    !attrs.has("aria-labelledby") &&
    !attrs.has("title")
  )
    emit(config, findings, "a11y/empty-control", {
      ...location,
      message: "Statically empty " + tag + " has no explicit accessible name.",
      suggestion:
        "Add text or a descriptive accessible label; verify the rendered accessible name.",
    });
}
export function htmlAnalysis(
  source: string,
  file: string,
  config: Config,
): Finding[] {
  const findings: Finding[] = [];
  const tree = parse(source, { sourceCodeLocationInfo: true });
  const visit = (node: Node) => {
    if ("tagName" in node) {
      const loc = node.sourceCodeLocation;
      const attrs = new Map(node.attrs.map((a) => [a.name, a.value]));
      const location = { file, line: loc?.startLine, column: loc?.startCol };
      // A nonempty element child might provide a name; do not guess.
      const potentiallyNamed = node.childNodes.some((n) =>
        n.nodeName === "#text" && "value" in n
          ? !!n.value.trim()
          : "tagName" in n,
      );
      if (loc)
        inspectAttributes(
          { tag: node.tagName, attrs, potentiallyNamed, location },
          config,
          findings,
        );
      if (node.tagName === "html" && loc && !attrs.get("lang")?.trim())
        emit(config, findings, "a11y/document-lang", {
          ...location,
          message: "HTML document has no nonempty lang attribute.",
          suggestion: 'Set the document language such as lang="en".',
        });
      if (
        node.tagName === "meta" &&
        attrs.get("name")?.toLowerCase() === "viewport" &&
        /user-scalable\s*=\s*(?:no|0)\b|maximum-scale\s*=\s*1(?:\.0+)?(?:\s|,|;|$)/i.test(
          attrs.get("content") ?? "",
        )
      )
        emit(config, findings, "a11y/viewport-zoom", {
          ...location,
          message: "Viewport meta limits user zoom.",
          suggestion: "Allow users to zoom and scale text.",
        });
      if (node.tagName === "style" && loc?.startTag) {
        const css = source.slice(
          loc.startTag.endOffset,
          loc.endTag?.startOffset ?? loc.endOffset,
        );
        const result = cssAnalysis(css, file, config);
        findings.push(
          ...result.findings.map((f) => ({
            ...f,
            line:
              f.line !== undefined
                ? f.line + loc.startTag!.endLine - 1
                : location.line,
            column:
              f.line === 1 && f.column
                ? f.column + loc.startTag!.endCol - 1
                : f.column,
            fixable: false,
          })),
        );
      }
      if (attrs.has("style")) {
        const result = cssAnalysis(
          "x{" + attrs.get("style") + "}",
          file,
          config,
        );
        findings.push(
          ...result.findings.map((f) => ({
            ...f,
            ...location,
            fixable: false,
          })),
        );
      }
    }
    if ("childNodes" in node) for (const child of node.childNodes) visit(child);
  };
  visit(tree);
  return findings;
}
