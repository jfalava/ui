import { defineStandard } from "@jfalava/ts-standard";

// Where this repo differs from the TypeScript scripts and workflows standard; STANDARD.md says why.
export default defineStandard({
  // The Rust crates' fmt, clippy and test, beside the Bun check.
  // rune/ (jfalava-ui-rune), its own Cargo workspace, checked and rendered on macOS.
  // blood/ (jfa_ui), a Blood workspace, checked and rendered on macOS.
  // blood-cli/ (jfa_cli), a Blood package of its own, checked on Linux.
  // mac picks where rune and blood run: the owner's Mac when it is online.
  ci: {
    filters: ["rust", "rune", "blood", "blood-cli"],
    jobs: ["rust", "rune", "blood", "blood-cli", "mac"],
  },
  exceptions: [
    {
      rule: "workflows/release-trigger",
      where: ".github/workflows/release.yml",
      why: "Each package and crate has its own version; a push to main that bumps a package.json or a crate's Cargo.toml publishes it, instead of shared v* tags.",
    },
  ],
});
