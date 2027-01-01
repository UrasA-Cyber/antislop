import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // CLI and MCP tests spawn real Node processes; the default 5s limit is
    // too tight on loaded Windows machines.
    testTimeout: 20000,
    hookTimeout: 20000,
  },
});
