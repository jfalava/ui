import { defineConfig } from "oxlint";

import { base } from "../oxlint.config.ts";

// No `effect` dependency, so only the generic anti-slop rules. nimbus/ is Cloudflare's code,
// copied unchanged by scripts/sync-nimbus.ts, so it is not linted here.
export default defineConfig({
  ...base,
  ignorePatterns: [...(base.ignorePatterns ?? []), "nimbus/**"],
});
