export type Severity = "off" | "info" | "warn" | "error";
export interface Finding {
  rule: string;
  severity: Exclude<Severity, "off">;
  message: string;
  suggestion: string;
  file: string;
  line?: number;
  column?: number;
  selector?: string;
  viewport?: string;
  fixable?: boolean;
}
export interface Report {
  mode: "scan" | "audit" | "fix";
  target: string;
  inspected: number;
  findings: Finding[];
  skipped: string[];
  counts: { info: number; warn: number; error: number };
  fixed?: number;
  dryRun?: boolean;
  baseline?: {
    previous: number;
    current: number;
    unchanged: number;
    resolved: number;
  };
}
export const rules = {
  "color/neon": {
    severity: "warn",
    description: "Highly saturated, bright literal colors.",
    threshold: 0.9,
  },
  "color/palette": {
    severity: "warn",
    description: "Too many distinct literal/computed colors.",
    threshold: 12,
  },
  "effect/gradient": {
    severity: "warn",
    description: "Repeated gradients or multiple gradient layers.",
    threshold: 3,
  },
  "effect/glow": {
    severity: "warn",
    description: "Large, unoffset shadow blur.",
    threshold: 18,
  },
  "shape/radius": {
    severity: "info",
    description: "Large border radii (not pills/circles).",
    threshold: 24,
  },
  "motion/infinite": {
    severity: "warn",
    description: "Infinite CSS animation without verified motion preference.",
  },
  "type/families": {
    severity: "warn",
    description: "Many font-family declarations.",
    threshold: 3,
  },
  "layout/spacing": {
    severity: "info",
    description: "Many different literal pixel spacing values.",
    threshold: 10,
  },
  "a11y/contrast": {
    severity: "error",
    description: "Text contrast below WCAG AA reference thresholds.",
  },
  "a11y/overflow": {
    severity: "error",
    description: "Horizontal document overflow in a tested viewport.",
    threshold: 2,
  },
  "css/duplicate": {
    severity: "info",
    description: "Adjacent identical CSS declarations; safely removable.",
  },
  "jsx/utility-effects": {
    severity: "warn",
    description: "Multiple decorative utility classes on one element.",
    threshold: 3,
  },
  "a11y/axe": {
    severity: "error",
    description:
      "Rendered accessibility violation identified by axe-core (excluding color contrast).",
  },
  "a11y/image-alt": {
    severity: "warn",
    description: "Static image element lacks an alt attribute.",
  },
  "a11y/empty-control": {
    severity: "warn",
    description:
      "Statically empty native button or link lacks an accessible name.",
  },
  "a11y/focus-outline": {
    severity: "warn",
    description:
      "Explicit focus outline removal with no same-rule replacement signal.",
  },
  "a11y/positive-tabindex": {
    severity: "warn",
    description: "Positive tabindex reorders keyboard navigation.",
  },
  "type/tiny-text": {
    severity: "info",
    description:
      "Very small literal or rendered text size; review readability.",
    threshold: 11,
  },
  "layout/fixed-width": {
    severity: "info",
    description:
      "Large fixed pixel width without a same-rule responsive max-width.",
    threshold: 600,
  },
  "effect/blur": {
    severity: "info",
    description: "Large backdrop blur; review performance and readability.",
    threshold: 16,
  },
  "a11y/viewport-zoom": {
    severity: "warn",
    description: "Static viewport declaration restricts zoom.",
  },
  "a11y/document-lang": {
    severity: "warn",
    description: "Full HTML document lacks a language attribute.",
  },
  "parser/error": {
    severity: "error",
    description: "Source could not be parsed or read.",
  },
} satisfies Record<
  string,
  { severity: Severity; description: string; threshold?: number }
>;
export type RuleId = keyof typeof rules;
export interface RuleOption {
  severity?: Severity;
  threshold?: number;
}
export interface Config {
  ignore: string[];
  rules: Partial<Record<RuleId, Severity | RuleOption>>;
}
export function option(
  config: Config,
  id: RuleId,
): { severity: Severity; threshold: number } {
  const base = rules[id] as { severity: Severity; threshold?: number };
  const user = config.rules[id];
  return {
    severity:
      typeof user === "string" ? user : (user?.severity ?? base.severity),
    threshold:
      typeof user === "object"
        ? (user.threshold ?? base.threshold ?? 0)
        : (base.threshold ?? 0),
  };
}
export function emit(
  config: Config,
  findings: Finding[],
  rule: RuleId,
  detail: Omit<Finding, "rule" | "severity">,
) {
  const { severity } = option(config, rule);
  if (severity !== "off") findings.push({ rule, severity, ...detail });
}
export function report(
  mode: Report["mode"],
  target: string,
  inspected: number,
  findings: Finding[],
  skipped: string[],
  fixed?: number,
): Report {
  findings.sort(
    (a, b) =>
      a.file.localeCompare(b.file) ||
      (a.viewport ?? "").localeCompare(b.viewport ?? "") ||
      (a.line ?? 0) - (b.line ?? 0) ||
      a.rule.localeCompare(b.rule),
  );
  const counts = { info: 0, warn: 0, error: 0 };
  for (const f of findings) counts[f.severity]++;
  return {
    mode,
    target,
    inspected,
    findings,
    skipped,
    counts,
    ...(fixed === undefined ? {} : { fixed }),
  };
}
