import { defineConfig } from "oxlint";

import { base } from "../oxlint.config.ts";

// No `effect` dependency, so only the generic anti-slop rules.
export default defineConfig({ ...base });
