# Standard exceptions

Exceptions to [@jfalava/ts-standard](https://github.com/jfalava/ts-standard) declared in `standard.config.ts`.

| Rule                        | Where                           | Script | Why                                                                                                                                                   |
| --------------------------- | ------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `workflows/release-trigger` | `.github/workflows/release.yml` |        | Each package and crate has its own version; a push to main that bumps a package.json or a crate's Cargo.toml publishes it, instead of shared v* tags. |

`ci.jobs` in `standard.config.ts` adds the `rust` job to `ci.yml`: fmt, clippy and test for the crates in `Cargo.toml`'s workspace, through cargo gc.

It also adds the `rune` job and filter: fmt, clippy and test for `rune/` (`jfalava-ui-rune`), its own Cargo workspace, on macOS, and headless renders of its gallery uploaded as the `rune-gallery` artifact. The filter adds the brand's tokens and TTFs, which the crate reads at compile time.

The `blood` job and filter do the same for `blood/` (`jfa_ui`), a Blood workspace: check, lint and test on macOS, and headless renders of its gallery uploaded as the `blood-gallery` artifact.

The `blood-cli` job and filter check, lint and test `blood-cli/` (`jfa_cli`), a Blood package of its own, on Linux. The filter adds the glyph sets and lines fixture its parity tests read from `effect-cli/`.

The `mac` job sends `rune` and `blood` to the owner's Mac, a self-hosted runner labelled `ui-mac`, when the `RUNNERS_TOKEN` secret shows it online, and to GitHub's `macos-15` otherwise. The repository requires approval for every external contributor's pull request, because a fork could aim a workflow at the Mac.
