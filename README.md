# ui

jfalava's shared UI, one Bun workspace per package.

| Package                                 | Folder        | What it is                                                                         |
| --------------------------------------- | ------------- | ---------------------------------------------------------------------------------- |
| [`@jfalava/ui-astro`](astro/)           | `astro/`      | Nimbus docs components for Astro sites, themed with the brand                      |
| [`@jfalava/ui-brand`](brand/)           | `brand/`      | The brand in plain CSS with no dependencies, plus an optional Tailwind v4 theme    |
| [`@jfalava/ui-effect-cli`](effect-cli/) | `effect-cli/` | Terminal UI for Effect CLIs: styles and glyphs, OSC 7501 status, progress, prompts |
| [`@jfalava/ui-og`](og/)                 | `og/`         | Share cards (OG images) for any site or framework, drawn with Satori and resvg     |

## Scripts

`bun run check` is the read-only gate; `bun run fix` is the only command that rewrites files. Both
run every package's script of the same name, then the repo-wide format and standard checks.

## Releases

Each package has its own version. To release one, bump the `version` in its `package.json` and
push to `main`: `release.yml` runs `check` and publishes, with npm trusted publishing, each package
whose version is not on npm yet. A package's first version is published by hand, since npm only
attaches a trusted publisher to a package that exists.
