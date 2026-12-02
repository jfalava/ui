# ui

jfalava's shared UI, one Bun workspace per package.

| Package                                 | Folder        | What it is                                                                         |
| --------------------------------------- | ------------- | ---------------------------------------------------------------------------------- |
| [`@jfalava/ui-astro`](astro/)           | `astro/`      | Nimbus docs components for Astro sites, themed with the brand                      |
| [`@jfalava/ui-brand`](brand/)           | `brand/`      | The brand in plain CSS with no dependencies, plus an optional Tailwind v4 theme    |
| [`@jfalava/ui-effect-cli`](effect-cli/) | `effect-cli/` | Terminal UI for Effect CLIs: styles and glyphs, OSC 7501 status, progress, prompts |

## Scripts

`bun run check` is the read-only gate; `bun run fix` is the only command that rewrites files. Both
run every package's script of the same name, then the repo-wide format and standard checks.

## Releases

Every package shares one version. A `v<version>` tag publishes each package whose version is not
on npm yet.
