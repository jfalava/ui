import { defineConfig } from "oxfmt";

// The same formatting as manifold, outfitting-manager and machine-memory.
export default defineConfig({
  printWidth: 100,
  tabWidth: 2,
  useTabs: false,
  endOfLine: "lf",
  semi: true,
  singleQuote: false,
  trailingComma: "all",
  insertFinalNewline: true,
  sortPackageJson: { sortScripts: true },
  // astro/nimbus/ is Cloudflare's code, copied unchanged by astro/scripts/sync-nimbus.ts.
  // brand's JSON files are written by brand/scripts/tokens.ts, and tokens:check compares them byte
  // for byte with its output.
  // The rest are the paths the ci.yml `changes` filter skips: a push touching only them runs no
  // check, so `check` must not read them or a mistake in one fails the next unrelated build. Bare
  // names match at any depth, which covers each package's own README.
  ignorePatterns: [
    "node_modules/**",
    "dist/**",
    "astro/nimbus/**",
    "brand/tokens.json",
    "brand/tailwind-merge.json",
    "README.md",
    "AGENTS.md",
    "CLAUDE.md",
    ".agents/**",
    ".zed/**",
    ".vscode/**",
    ".github/dependabot.yml",
  ],
});
