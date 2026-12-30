import { defineStandard } from "@jfalava/ts-standard";

// Where this repo differs from the TypeScript scripts and workflows standard; STANDARD.md says why.
export default defineStandard({
  // blood/ (jfa_ui), a Blood workspace, checked and rendered on macOS.
  // blood-cli/ (jfa_cli), a Blood package of its own, checked on Linux.
  // mac picks where blood runs: the owner's Mac when it is online.
  ci: {
    filters: ["blood", "blood-cli"],
    jobs: ["blood", "blood-cli", "mac"],
  },
  exceptions: [
    {
      rule: "workflows/release-trigger",
      where: ".github/workflows/release.yml",
      why: "Each package has its own version; a push to main that bumps a package.json publishes it, instead of shared v* tags.",
    },
  ],
});
