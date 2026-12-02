# Standard exceptions

Exceptions to [@jfalava/ts-standard](https://github.com/jfalava/ts-standard) declared in `standard.config.ts`.

| Rule                        | Where                           | Script | Why                                                                                                                           |
| --------------------------- | ------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `workflows/release-trigger` | `.github/workflows/release.yml` |        | Each package has its own version; a push to main that bumps a package's package.json publishes it, instead of shared v* tags. |
