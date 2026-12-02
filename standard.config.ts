import { defineStandard } from "@jfalava/ts-standard";

// Where this repo differs from the TypeScript scripts and workflows standard; STANDARD.md says why.
export default defineStandard({
  // The Rust crates' fmt, clippy and test, beside the Bun check.
  ci: { filters: ["rust"], jobs: ["rust"] },
  exceptions: [
    {
      rule: "workflows/release-trigger",
      where: ".github/workflows/release.yml",
      why: "Each package and crate has its own version; a push to main that bumps a package.json or a crate's Cargo.toml publishes it, instead of shared v* tags.",
    },
  ],
});
