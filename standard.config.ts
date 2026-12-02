import { defineStandard } from "@jfalava/ts-standard";

// Where this repo differs from the TypeScript scripts and workflows standard; STANDARD.md says why.
export default defineStandard({
  exceptions: [
    {
      rule: "workflows/release-trigger",
      where: ".github/workflows/release.yml",
      why: "Each package has its own version; a push to main that bumps a package's package.json publishes it, instead of shared v* tags.",
    },
  ],
});
