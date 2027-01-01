#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { readFile, realpath } from "node:fs/promises";
import { resolve } from "node:path";
import { scan, confinedPath } from "./scan.js";
import { rules } from "./types.js";
import {
  composePrompt,
  tokenPreset,
  palettes,
  contrastCheck,
} from "./studio.js";
import { defaults } from "./config.js";
const root = await realpath(resolve(process.argv[2] ?? process.cwd()));
const pkg = JSON.parse(
  await readFile(new URL("../package.json", import.meta.url), "utf8"),
);
const server = new McpServer({ name: "antislop", version: pkg.version });
import { searchCatalog, getCatalogItem } from "./catalog.js";
server.registerTool(
  "list_rules",
  {
    description: "List supported deterministic rules and defaults.",
    inputSchema: {},
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async () => ({
    content: [{ type: "text", text: JSON.stringify(rules, null, 2) }],
  }),
);
server.registerTool(
  "scan_ui",
  {
    description:
      "Read-only CSS and JSX/TSX inspection in the configured workspace. No network calls or source edits. Use findings to propose targeted changes.",
    inputSchema: { path: z.string().default(".") },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async ({ path }) => {
    try {
      const target = await confinedPath(root, path);
      const result = await scan(target, { config: defaults });
      const limit = 200;
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                ...result,
                findings: result.findings.slice(0, limit),
                omittedFindings: Math.max(0, result.findings.length - limit),
              },
              null,
              2,
            ),
          },
        ],
      };
    } catch (error) {
      return {
        isError: true,
        content: [{ type: "text", text: (error as Error).message }],
      };
    }
  },
);
server.registerTool(
  "search_library",
  {
    description:
      "Search the offline AntiSlop prompt, skill, visual reference and resource catalog.",
    inputSchema: {
      query: z.string().default(""),
      kind: z
        .enum(["prompt", "guide", "skill", "resource", "reference"])
        .optional(),
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async ({ query, kind }) => ({
    content: [
      {
        type: "text",
        text: JSON.stringify(
          await searchCatalog(query, kind ? [kind] : undefined),
          null,
          2,
        ),
      },
    ],
  }),
);
server.registerTool(
  "get_library_item",
  {
    description:
      "Read a bundled library item by exact catalog ID. No network access or arbitrary file reads.",
    inputSchema: { id: z.string() },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async ({ id }) => {
    try {
      const item = await getCatalogItem(id);
      return {
        content: [{ type: "text", text: JSON.stringify(item, null, 2) }],
      };
    } catch (error) {
      return {
        isError: true,
        content: [{ type: "text", text: (error as Error).message }],
      };
    }
  },
);
for (const item of await searchCatalog()) {
  const uri = "antislop://library/" + item.id;
  server.registerResource(
    item.id,
    uri,
    {
      title: item.title,
      description: item.description,
      mimeType: "text/markdown",
    },
    async () => ({
      contents: [
        {
          uri,
          mimeType: "text/markdown",
          text: (await getCatalogItem(item.id)).content,
        },
      ],
    }),
  );
  if (item.kind === "prompt") {
    server.registerPrompt(
      item.id,
      { title: item.title, description: item.description },
      async () => ({
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: (await getCatalogItem(item.id)).content,
            },
          },
        ],
      }),
    );
  }
}
server.registerTool(
  "compose_prompt",
  {
    description:
      "Compose an offline project-specific UI prompt from the user's brief and bundled templates.",
    inputSchema: {
      project: z.string(),
      audience: z.string(),
      task: z.string(),
      direction: z.string().optional(),
      constraints: z.string().optional(),
      templates: z.array(z.string()).max(6).optional(),
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async (brief) => {
    try {
      return { content: [{ type: "text", text: await composePrompt(brief) }] };
    } catch (error) {
      return {
        isError: true,
        content: [{ type: "text", text: (error as Error).message }],
      };
    }
  },
);
server.registerTool(
  "design_tokens",
  {
    description:
      "List or export original starter token palettes and actual contrast checks.",
    inputSchema: { preset: z.string().optional() },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async ({ preset }) => {
    try {
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              preset ? tokenPreset(preset) : Object.keys(palettes),
              null,
              2,
            ),
          },
        ],
      };
    } catch (error) {
      return {
        isError: true,
        content: [{ type: "text", text: (error as Error).message }],
      };
    }
  },
);
server.registerTool(
  "check_contrast",
  {
    description: "Calculate WCAG contrast for supported opaque colors.",
    inputSchema: { foreground: z.string(), background: z.string() },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async ({ foreground, background }) => {
    try {
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              contrastCheck(foreground, background),
              null,
              2,
            ),
          },
        ],
      };
    } catch (error) {
      return {
        isError: true,
        content: [{ type: "text", text: (error as Error).message }],
      };
    }
  },
);
await server.connect(new StdioServerTransport());
