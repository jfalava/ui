# Standard exceptions

Exceptions to [@jfalava/ts-standard](https://github.com/jfalava/ts-standard) declared in `standard.config.ts`.

| Rule                        | Where                           | Script | Why                                                                                                                 |
| --------------------------- | ------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------- |
| `workflows/release-trigger` | `.github/workflows/release.yml` |        | Each package has its own version; a push to main that bumps a package.json publishes it, instead of shared v* tags. |

`ci.filters` and `ci.jobs` in `standard.config.ts` add three jobs to `ci.yml`.

The `blood` job and filter are for `blood/` (`jfa_ui`), a Blood workspace: check, lint and test on macOS, and headless renders of its gallery uploaded as the `blood-gallery` artifact.

The `blood-cli` job and filter check, lint and test `blood-cli/` (`jfa_cli`), a Blood package of its own, on Linux. The filter adds the glyph sets and lines fixture its parity tests read from `effect-cli/`.

The `mac` job sends `blood` to the owner's Mac, a self-hosted runner labelled `ui-mac`, when the `RUNNERS_TOKEN` secret shows it online, and to GitHub's `macos-15` otherwise. The repository requires approval for every external contributor's pull request, because a fork could aim a workflow at the Mac.
