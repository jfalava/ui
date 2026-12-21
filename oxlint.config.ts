import { fileURLToPath } from "node:url";

import cloudflare from "@cloudflare/oxlint-config";
import { defineConfig } from "oxlint";
import type { DummyRuleMap, OxlintConfig } from "oxlint";

// @cloudflare/oxlint-config without its root-only options, which only the default export adds.
const { options: presetOptions, ...preset } = cloudflare;

// The anti-slop rules the preset does not carry. An absolute path resolves the same from every
// package config that spreads `base`. Effect code needs no oxlint preset: the tsconfig's
// `@effect/language-service` entry makes `--type-check` report @effect/tsgo's diagnostics.
const antiSlop = fileURLToPath(import.meta.resolve("@jfalava/ts-standard/oxlint"));

const antiSlopRules: DummyRuleMap = {
  "anti-slop/no-module-mocking": "error",
  "anti-slop/require-safety-comment-for-type-assertion": "error",
};

// @cloudflare/oxlint-config turns on oxlint's `react` plugin, hooks included, for every package.
// Its rules assume React (`className` and `htmlFor`, any `use(...)` call is a hook) and report
// Effect UI code. No package here lists `react`; one that does adds this back to its config.
// Without the plugin, oxlint ignores the preset's `react/*` entries in `rules`.
export const react = {
  plugin: "react",
  rules: {
    // Off in `base`: oxlint's version reads only React's `htmlFor`.
    "jsx-a11y/label-has-associated-control": "error",
  } satisfies DummyRuleMap,
} as const;

const plugins: NonNullable<OxlintConfig["plugins"]> = [
  ...(preset.plugins ?? []),
  "typescript",
  "unicorn",
  "oxc",
  "import",
];

// Preset rules turned off for good, each with its reason.
const policyRules: DummyRuleMap = {
  // Taste: `T[]` and `Array<T>` are both fine.
  "typescript/array-type": "off",
  // Effect idioms: `import * as Schema`, Data.TaggedError classes checked with instanceof, and
  // generator callbacks declared next to their Effect.gen.
  "import/no-namespace": "off",
  "@nkzw/no-instanceof": "off",
  "unicorn/consistent-function-scoping": "off",
  // Vitest's expect takes a failure message as its second argument, as in manifold.
  "vitest/valid-expect": ["error", { maxArgs: 2 }],
  // It reads only React's `htmlFor`; `react` turns it on.
  "jsx-a11y/label-has-associated-control": "off",
};

// Rules that fail when first turned on go here as `"<rule>": "off", // <findings>` until each
// finding is fixed or disabled at its line with a reason. The map ends empty.
const pendingRules: DummyRuleMap = {};

// The shared base for package configs. Packages spread it; `extends` would drop env and overrides.
export const base = defineConfig({
  ...preset,
  plugins: plugins.filter(
    (plugin, index) => plugin !== react.plugin && plugins.indexOf(plugin) === index,
  ),
  jsPlugins: [...(preset.jsPlugins ?? []), { name: "anti-slop", specifier: antiSlop }],
  // The preset turns oxlint's correctness category off.
  categories: { correctness: "error" },
  env: { ...preset.env, builtin: true },
  ignorePatterns: ["**/dist/**"],
  rules: {
    ...preset.rules,
    ...antiSlopRules,
    ...policyRules,
    ...pendingRules,
  },
});

// Root-only options. Package lint scripts pass `--type-aware --type-check` and
// `--report-unused-disable-directives-severity=error` on the command line instead.
export default defineConfig({
  ...base,
  options: {
    ...presetOptions,
    typeAware: true,
    typeCheck: true,
  },
});
