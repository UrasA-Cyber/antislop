import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

export type CatalogKind =
  "prompt" | "guide" | "skill" | "resource" | "reference";
export interface CatalogItem {
  id: string;
  kind: CatalogKind;
  category: string;
  title: string;
  description: string;
  file: string;
  image?: string;
  demo?: string;
  url?: string;
  license?: string;
  licenseUrl?: string;
}
const root = new URL("../", import.meta.url);
export const libraryPath = fileURLToPath(new URL("library/index.html", root));
let cached: Promise<CatalogItem[]> | undefined;

async function catalog(): Promise<CatalogItem[]> {
  cached ??= readFile(new URL("library/catalog.json", root), "utf8").then(
    (raw) => {
      const records = JSON.parse(raw) as CatalogItem[];
      const ids = new Set<string>();
      for (const record of records) {
        if (
          !/^[a-z0-9-]+$/.test(record.id) ||
          ids.has(record.id) ||
          !/^(prompts|design-guides|skills|resources|references)\/[a-zA-Z0-9_/-]+\.md$/.test(
            record.file,
          )
        )
          throw new Error("Invalid bundled catalog record: " + record.id);
        ids.add(record.id);
      }
      return records;
    },
  );
  return cached;
}
export async function searchCatalog(
  query = "",
  kinds?: CatalogKind[],
): Promise<CatalogItem[]> {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return (await catalog())
    .filter((item) => {
      const text = [
        item.id,
        item.kind,
        item.category,
        item.title,
        item.description,
        item.license ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return (
        (!kinds || kinds.includes(item.kind)) &&
        terms.every((term) => text.includes(term))
      );
    })
    .map((item) => ({ ...item }));
}
export async function getCatalogItem(
  id: string,
): Promise<CatalogItem & { content: string }> {
  const item = (await catalog()).find((record) => record.id === id);
  if (!item) throw new Error("Unknown catalog ID: " + id);
  const content = await readFile(new URL(item.file, root), "utf8");
  return { ...item, content };
}
