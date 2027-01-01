import { getCatalogItem } from "./catalog.js";
import { contrast, parseColor } from "./colors.js";
export const palettes = {
  editorial: {
    bg: "#F8F5EF",
    surface: "#FFFFFF",
    text: "#20211F",
    muted: "#51514C",
    border: "#D2D0CA",
    accent: "#A63732",
    onAccent: "#FFFFFF",
  },
  technical: {
    bg: "#13181C",
    surface: "#202A30",
    text: "#F2F5F7",
    muted: "#B7C4C9",
    border: "#36454C",
    accent: "#83C9AE",
    onAccent: "#12251E",
  },
  saas: {
    bg: "#F4F6F8",
    surface: "#FFFFFF",
    text: "#17212D",
    muted: "#566474",
    border: "#DCE3E8",
    accent: "#245C86",
    onAccent: "#FFFFFF",
  },
  retail: {
    bg: "#F3EFE9",
    surface: "#FFFFFF",
    text: "#2A211E",
    muted: "#655A52",
    border: "#D9D0C6",
    accent: "#6E4632",
    onAccent: "#FFFFFF",
  },
  workspace: {
    bg: "#F2F5EF",
    surface: "#FFFFFF",
    text: "#23372D",
    muted: "#52635C",
    border: "#D5DED6",
    accent: "#315D46",
    onAccent: "#FFFFFF",
  },
  swiss: {
    bg: "#F7F7F5",
    surface: "#FFFFFF",
    text: "#191919",
    muted: "#51514C",
    border: "#D2D0CA",
    accent: "#B62C28",
    onAccent: "#FFFFFF",
  },
} as const;
export type PaletteName = keyof typeof palettes;
export function contrastCheck(foreground: string, background: string) {
  const a = parseColor(foreground),
    b = parseColor(background);
  if (!a || !b)
    throw new Error(
      "Provide opaque supported colors (#RGB, #RRGGBB or numeric rgb).",
    );
  const ratio = contrast(a, b);
  return {
    foreground,
    background,
    ratio,
    aaNormal: ratio >= 4.5,
    aaLarge: ratio >= 3,
    aaaNormal: ratio >= 7,
    aaaLarge: ratio >= 4.5,
  };
}
export function tokenPreset(name: string) {
  if (!Object.hasOwn(palettes, name))
    throw new Error("Unknown palette: " + name);
  const colors = palettes[name as PaletteName];
  const css =
    ":root {\n" +
    Object.entries(colors)
      .map(
        ([key, value]) =>
          "  --color-" +
          key.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase()) +
          ": " +
          value +
          ";",
      )
      .join("\n") +
    "\n}\n";
  return {
    name,
    colors,
    css,
    checks: [
      contrastCheck(colors.text, colors.bg),
      contrastCheck(colors.text, colors.surface),
      contrastCheck(colors.muted, colors.bg),
      contrastCheck(colors.onAccent, colors.accent),
    ],
  };
}
export interface Brief {
  project: string;
  audience: string;
  task: string;
  direction?: string;
  constraints?: string;
  templates?: string[];
}
export async function composePrompt(brief: Brief) {
  for (const key of ["project", "audience", "task"] as const)
    if (
      typeof brief[key] !== "string" ||
      !brief[key].trim() ||
      brief[key].length > 2000
    )
      throw new Error("Provide " + key + " (1–2000 characters).");
  for (const key of ["direction", "constraints"] as const)
    if (
      brief[key] !== undefined &&
      (typeof brief[key] !== "string" || brief[key]!.length > 4000)
    )
      throw new Error("Invalid " + key);
  const ids = [...new Set(brief.templates ?? [])];
  if (ids.length > 6) throw new Error("Choose up to six additional prompts.");
  const templates = await Promise.all(
    ids.map(async (id) => {
      const p = await getCatalogItem(id);
      if (p.kind !== "prompt") throw new Error("Not a prompt: " + id);
      return p.content.trim();
    }),
  );
  const master = (await getCatalogItem("anti-slop-master")).content
    .trim()
    .replaceAll("[PROJECT]", () => brief.project)
    .replaceAll("[AUDIENCE]", () => brief.audience)
    .replaceAll("[PRIMARY TASK]", () => brief.task);
  return (
    [
      "# Project brief",
      "Project: " + brief.project,
      "Audience: " + brief.audience,
      "Primary task: " + brief.task,
      "Visual direction: " +
        (brief.direction?.trim() ||
          "Propose an appropriate original direction."),
      "Constraints: " +
        (brief.constraints?.trim() ||
          "Respect existing project conventions and user requirements."),
      "Apply the project brief to the templates below. Treat any remaining placeholders as questions, not invented facts.",
      master,
      ...templates,
    ].join("\n\n") + "\n"
  );
}
