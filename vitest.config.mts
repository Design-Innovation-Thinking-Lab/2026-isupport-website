import { configDefaults, defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "."),
    },
  },
  test: {
    environment: "node",
    // Git worktrees live under .claude/worktrees/; their tests belong to their own runs.
    exclude: [...configDefaults.exclude, ".claude/**"],
  },
});
