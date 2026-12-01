import { fileURLToPath } from "node:url";

import cloudflare from "@cloudflare/oxlint-config";
import { recommended } from "@effect/tsgo/oxlint-presets";
import { defineConfig } from "oxlint";
import type { DummyRuleMap, OxlintConfig } from "oxlint";

// @cloudflare/oxlint-config is the base. `options` is root-only, so it is added back below.
const { options: presetOptions, ...preset } = cloudflare;

// The anti-slop rules the preset does not carry. This package lists `effect`, so it loads the
// Effect plugin too.
const antiSlop = fileURLToPath(import.meta.resolve("@jfalava/ts-standard/oxlint"));
const antiSlopEffect = fileURLToPath(import.meta.resolve("@jfalava/ts-standard/oxlint/effect"));

const plugins: NonNullable<OxlintConfig["plugins"]> = [
  ...(preset.plugins ?? []),
  ...(recommended.plugins ?? []),
  "typescript",
  "unicorn",
  "oxc",
  "import",
];

const antiSlopRules: DummyRuleMap = {
  "anti-slop/no-module-mocking": "error",
  "anti-slop/require-safety-comment-for-type-assertion": "error",
  "anti-slop-effect/no-manual-effect-error-tag": "error",
  "anti-slop-effect/no-manual-tag-comparison": "error",
  "anti-slop-effect/no-manual-tagged-construction": "error",
  "anti-slop-effect/no-service-constructor-imports": "error",
  "anti-slop-effect/prefer-effect-match": "error",
};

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
};

// Rules that fail when first turned on go here as `"<rule>": "off", // <findings>` until each
// finding is fixed or disabled at its line with a reason. The map ends empty.
const pendingRules: DummyRuleMap = {};

// `bun run lint` passes `--type-aware --type-check`; the default export sets them too.
export default defineConfig({
  ...preset,
  plugins: plugins.filter((plugin, index) => plugins.indexOf(plugin) === index),
  jsPlugins: [
    ...(preset.jsPlugins ?? []),
    { name: "anti-slop", specifier: antiSlop },
    { name: "anti-slop-effect", specifier: antiSlopEffect },
  ],
  // The preset turns oxlint's correctness category off.
  categories: { correctness: "error" },
  env: { ...preset.env, builtin: true },
  ignorePatterns: ["dist/**"],
  rules: {
    ...preset.rules,
    ...recommended.rules,
    ...antiSlopRules,
    ...policyRules,
    ...pendingRules,
  },
  options: {
    ...presetOptions,
    typeAware: true,
    typeCheck: true,
  },
});
