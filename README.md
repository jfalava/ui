# ui

jfalava's shared UI: a Bun workspace of npm packages and two Blood packages used from git.

| Package                                 | Folder        | What it is                                                                             |
| --------------------------------------- | ------------- | -------------------------------------------------------------------------------------- |
| [`@jfalava/ui-astro`](astro/)           | `astro/`      | Nimbus docs components for Astro sites, themed with the brand                          |
| [`@jfalava/ui-brand`](brand/)           | `brand/`      | The brand in plain CSS with no dependencies, plus an optional Tailwind v4 theme        |
| [`@jfalava/ui-effect-cli`](effect-cli/) | `effect-cli/` | Terminal UI for Effect CLIs: styles and glyphs, OSC 7501 status, progress, prompts     |
| [`@jfalava/ui-effect-ui`](effect-ui/)   | `effect-ui/`  | Unstyled web UI for Effect UI apps: Omnibar, Vellum and Folio writers, Sidebar, Toasts |
| [`@jfalava/ui-look`](look/)             | `look/`       | The look of ui-effect-ui's blocks and the controls around them, on ui-brand's theme    |
| [`@jfalava/ui-og`](og/)                 | `og/`         | Share cards (OG images) for any site or framework, drawn in WebAssembly                |
| [`jfa_ui`](blood/) (git)                | `blood/`      | Components for native apps on Blood's `ui`, drawn from a theme the app passes in       |
| [`jfa_cli`](blood-cli/) (git)           | `blood-cli/`  | Terminal UI for Blood CLIs: ui-effect-cli's glyphs and lines, OSC 7501, a live row     |

Two private workspaces use them: `site/` is Branding, the showcase of every package at
[ui.jfa.dev](https://ui.jfa.dev), and `iac/` is the Alchemy stack that deploys it.

## Scripts

`bun run check` is the read-only gate; `bun run fix` is the only command that rewrites files. Both
run every package's script of the same name, then the repo-wide format and standard checks.
`blood/` is a Blood workspace, checked on macOS, and `blood-cli/` a Blood package of its own: their
READMEs have the commands.

`bun run dev` serves Branding locally. `bun run plan` shows what a deploy would change;
`bun run deploy` deploys from your machine, asking first.

## Deploys

Cloudflare Workers Builds deploys Branding on every push to `main`; no GitHub workflow deploys.

| Setting | Value |
| --- | --- |
| Branch | `main` |
| Build command | `bun run ci:build` |
| Deploy command | `bun run ci:deploy` |
| Build cache | On |
| Watch paths include | `*` |

A push that touches only these paths starts no build, since the deploy never reads them:

| Exclude | Why |
| --- | --- |
| `*README.md`, `*AGENTS.md`, `STANDARD.md`, `LICENSE*` | Docs and licences; nothing builds from them |
| `.agents/*`, `.github/*`, `.gitignore` | Agent and GitHub settings; `ci.yml` checks them |
| `oxlint.config.ts`, `oxfmt.config.ts`, `standard.config.ts` | Lint, format and standard settings, which `ci.yml` runs |
| `astro/*`, `blood/*`, `blood-cli/*` | Packages Branding does not import |

## Releases

Each npm package has its own version. To release one, bump the `version` in its `package.json` and
push to `main`: `release.yml` publishes, with npm trusted publishing, each package whose version is
not on npm yet. A first version is published by hand, since npm only attaches a trusted publisher to
a package that exists. The Blood packages are used from git at a commit.

A package that depends on another one here declares it as `workspace:^`, which is published as a
caret range (`^0.4.1`), so a site that uses several of them installs one copy of the shared one.
On 0.x that range covers patch releases only; a new minor of the shared package needs a release
of each package that depends on it. Third-party dependencies are pinned exactly.
