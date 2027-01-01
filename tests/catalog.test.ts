import { expect, it } from "vitest";
import { searchCatalog, getCatalogItem, libraryPath } from "../src/catalog.js";
import { readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

it("contains unique, valid and readable catalog entries and asset paths", async () => {
  const items = await searchCatalog();
  expect(items).toHaveLength(84);
  expect(new Set(items.map((x) => x.id)).size).toBe(items.length);
  expect(items.filter((x) => x.kind === "prompt")).toHaveLength(50);
  for (const item of items) {
    expect((await getCatalogItem(item.id)).content.length).toBeGreaterThan(180);
    for (const path of [item.image, item.demo])
      if (path) expect((await stat(resolve(path))).isFile()).toBe(true);
    if (item.kind === "resource") {
      expect(item.url).toMatch(/^https:\/\//);
      expect(item.licenseUrl).toMatch(/^https:\/\//);
      expect(item.license).toBeTruthy();
    }
  }
});
it("searches by multiple words and kind, returns empty for unmatched terms", async () => {
  expect(
    (await searchCatalog("saas landing", ["prompt"])).map((x) => x.id),
  ).toEqual(["saas-landing"]);
  expect(await searchCatalog("not-present-xyz")).toEqual([]);
  expect((await searchCatalog("", ["reference"])).length).toBe(8);
});
it("rejects unknown IDs and arbitrary paths", async () => {
  await expect(getCatalogItem("../package.json")).rejects.toThrow(
    "Unknown catalog ID",
  );
  await expect(getCatalogItem("absent")).rejects.toThrow("Unknown catalog ID");
});
it("CLI lists prompts and prints exact copyable content and metadata", async () => {
  const cli = (...args: string[]) =>
    spawnSync(process.execPath, ["dist/cli.js", ...args], { encoding: "utf8" });
  const list = cli("prompts", "saas", "--json");
  expect(list.status).toBe(0);
  expect(
    JSON.parse(list.stdout).some(
      (x: { id: string }) => x.id === "saas-landing",
    ),
  ).toBe(true);
  const show = cli("prompt", "anti-slop-master");
  expect(show.status).toBe(0);
  expect(show.stdout).toBe((await getCatalogItem("anti-slop-master")).content);
  expect(cli("resource", "../package.json").status).toBe(2);
  expect(cli("prompt", "color-guide").status).toBe(2);
  expect(cli("library").stdout.trim()).toBe(libraryPath);
  expect(await readFile(libraryPath, "utf8")).toContain("Copy prompt");
});
it("MCP exposes standard prompts, resources and read-only search/get tools", async () => {
  const client = new Client({ name: "catalog-test", version: "1.0.0" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [resolve("dist/mcp.js"), resolve("examples")],
  });
  try {
    await client.connect(transport);
    const all = await client.listPrompts();
    expect(all.prompts.length).toBe(50);
    expect(all.prompts.some((x) => x.name === "anti-slop-master")).toBe(true);
    const prompt = await client.getPrompt({ name: "anti-slop-master" });
    expect(prompt.messages[0]?.content).toEqual({
      type: "text",
      text: (await getCatalogItem("anti-slop-master")).content,
    });
    const resources = await client.listResources();
    expect(resources.resources.length).toBe(84);
    const resource = await client.readResource({
      uri: "antislop://library/color-guide",
    });
    expect(resource.contents[0]?.text).toBe(
      (await getCatalogItem("color-guide")).content,
    );
    const search = await client.callTool({
      name: "search_library",
      arguments: { query: "typography", kind: "guide" },
    });
    expect(search.isError).not.toBe(true);
    const text = (search.content as { text: string }[])[0]!.text;
    expect(JSON.parse(text).map((x: { id: string }) => x.id)).toContain(
      "typography-guide",
    );
    const bad = await client.callTool({
      name: "get_library_item",
      arguments: { id: "../package.json" },
    });
    expect(bad.isError).toBe(true);
    const get = await client.callTool({
      name: "get_library_item",
      arguments: { id: "lucide" },
    });
    expect(get.isError).not.toBe(true);
    expect(
      JSON.parse((get.content as { text: string }[])[0]!.text).license,
    ).toContain("ISC");
  } finally {
    await client.close();
  }
}, 15000);
