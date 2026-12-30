# Architecture

jfalava's shared UI, one source of design for every site, CLI and app: the brand's CSS, tokens and fonts come first, and each surface (Astro docs, Effect web apps, share cards, Effect, clap and Blood terminals, Rune apps) reads them and adds its own components. `blood/`, for native apps on Blood, is the exception: it has a neutral theme and does not read the brand. It is a Bun workspace of npm packages and the Branding site that shows them, a Cargo workspace with one published crate, a second Cargo workspace for the Rune theme, a Blood workspace and a separate Blood package.

## Packages

- `brand/` (`@jfalava/ui-brand`): the brand in plain CSS with no dependencies, plus a Tailwind v4 theme. `brand/tokens.css` is the single source of its values; `brand/tokens.json` and `brand/tailwind-merge.json` are generated from it by `brand/scripts/tokens.ts` for consumers that cannot read CSS. It also owns the fonts (`brand/fonts.css`, `brand/ttf/`). It depends on no other package here.
- `astro/` (`@jfalava/ui-astro`): Nimbus docs components for Astro sites. `astro/nimbus/` is Cloudflare's Nimbus code, copied unchanged by `astro/scripts/sync-nimbus.ts` and never edited by hand; `astro/theme.css` is jfalava's own layer, which imports the brand's fonts and tokens and points Nimbus's theme at them. Depends on `brand/`.
- `effect-ui/` (`@jfalava/ui-effect-ui`): unstyled web components for Effect UI apps, in `effect-ui/src/`: Omnibar search (`omnibar.ts`) and the CommandPalette around it (`palette.ts`), the Vellum and Folio writers (`vellum.ts`, `folio.ts`, with `blocks.ts` and `history.ts`), Hotkeys (`hotkeys.ts`), the Ledger table (`ledger.ts`), the SettingsWindow (`settings.ts`), Sidebar navigation (`sidebar.ts`) and the quick-settings popover over its footer (`menu.ts`), the page Frame beside it (`frame.ts`), Toasts (`toast.ts`), and the colour mode and rail kept in localStorage (`preferences.ts`). Each part carries a `ui-*` class for the app's CSS; `effect-ui/src/parts.ts` holds the view functions they share (`icon.ts` exports its `Icon`), and `effect-ui/layout.css` is the only stylesheet, the layout they need to work. Depends on no other package here.
  `section-tabs.ts` draws a row of links for routed sections or buttons for switching local views. `look/controls.css` supplies its underline and scroll fades.
  `effect-ui/src/workspace.ts` owns the headless group and pane model. `tab-history.ts` builds on it for routed apps: each pane is a tab with its own route history, and the focused one owns the URL. `chrome-tabs.ts` draws the strip and panels, and `split-panes.ts` measures and draws one group's panes. Apps can use either view alone.
- `look/` (`@jfalava/ui-look`): the look of `effect-ui/`'s blocks and the controls around them (`.ui-button`, `.ui-card`, `.ui-field`, `.ui-tone-select`). `look/look.css` imports `brand/tailwind.css`, `look/workspace.css` and `look/controls.css`. Apps with their own theme can import the workspace layout and control colors separately without loading the brand. `look/test/look.test.ts` compiles the stylesheet and fails when a `ui-*` class in `effect-ui/src/` has no rule. Depends on `brand/`; reads `effect-ui/` only in that test.
- `og/` (`@jfalava/ui-og`): share cards (OG images) for any site or framework. `og/scripts/card.ts` bakes the design and the brand's tokens and fonts into `og/src/card.bin`, which isn't in git, and `@jfalava/og` (WebAssembly, from github.com/jfalava/og.blood) draws 1200 × 630 JPEGs from it. `og/src/index.ts` is the entry for Node and Bun and `og/src/worker.ts` the one for Cloudflare Workers, `og/src/paths.ts` maps a page's address to its card, and `og/src/vite.ts` is the Vite plugin that emits the cards with a build's assets. Depends on `brand/` only to bake.
- `effect-cli/` (`@jfalava/ui-effect-cli`): terminal UI for Effect CLIs, one module per export in `effect-cli/src/`: styles and glyphs (`style.ts`), OSC 7501 status (`status.ts`), progress, prompts, tables, help and Listr output. It reads nothing from the other packages.
- `clap/` (`jfalava-ui-clap`, a crate on crates.io): terminal UI for clap CLIs, the Rust counterpart of `effect-cli/`. It takes `effect-cli/`'s glyph sets and status lines, and `clap/tests/parity.rs` fails when the two drift. Member of the root Cargo workspace in `Cargo.toml`.
- `site/` (`@jfalava/ui-site`, private): Branding, the showcase at ui.jfa.dev. An Effect UI page drawn with `effect-ui/` in `look/`'s look, mounted in the browser from `site/src/main.ts` (`site/src/App.ts` is the root, `site/src/demos/` the live blocks). It reads `effect-ui/`, `effect-cli/` and `og/` from their source rather than their dist: `site/vite.config.ts` aliases `@jfalava/ui-effect-ui/*` to `effect-ui/src/`, runs `effect-cli/` at build time for the Terminal section (`site/terminal-specimens.ts`) and draws the share cards with `og/src/vite.ts`. `site/section-pages.ts` builds an HTML page for each section in `site/src/sections.ts`, such as `/cards`, with its own title, description and card.
- `iac/` (`@jfalava/ui-iac`, private): the Alchemy stack in `iac/alchemy.run.ts` that builds `site/` and serves it as static assets from one Worker on ui.jfa.dev.
- `rune/` (`jfalava-ui-rune`, a crate that is `publish = false` and used from git): the brand for Rune apps, a rune-kit theme with an update badge, callouts and other components. `rune/src/lib.rs` embeds `brand/tokens.json` and the fonts in `brand/ttf/` at compile time. It is a Cargo workspace of its own, excluded from the root one, so Rune's wgpu and winit stay out of `clap/`'s lockfile and Linux build.
- `blood/` (`jfa_ui`, a Blood package used from git): components for native apps on Blood's `ui`, the counterpart of `rune/`. Every component draws from the `Theme` value in `blood/theme.blood` that the app passes in. `blood/gallery/` (`jfa_ui.gallery`) is a program that shows them all, a workspace member of its own. Depends on no other package here.
- `blood-cli/` (`jfa_cli`, a Blood package used from git): terminal UI for Blood CLIs, the counterpart of `clap/`: glyph sets and status lines, OSC 7501 status, a live row and help colours. `blood-cli/term.blood` has the `Term` a program holds, and `Term.watch` in `row.blood` draws the row. `blood-cli/parity_tests.blood` fails when its glyphs or lines drift from `effect-cli/`'s. It pins its own compiler and is not a member of `blood/`'s workspace, so a CLI does not fetch `ui`.

```text
brand/ ──► astro/
   │  ├───► og/
   │  ├───► look/      (its test checks every effect-ui/ class has a rule)
   │  └───► rune/      (compile-time include of tokens and fonts)
effect-ui/            (no dependency here)
blood/                (no dependency here)
effect-cli/ ◄── parity ──► clap/, blood-cli/

site/ ◄── every web package, from source ──  iac/ deploys site/ to ui.jfa.dev
```

## Flow

A brand change reaches every surface by one path:

1. Edit a value in `brand/tokens.css`.
2. `bun run tokens` in `brand/` rewrites `brand/tokens.json` and `brand/tailwind-merge.json`; `tokens:check` fails when either is stale.
3. The web packages pick the CSS up through `@jfalava/ui-brand`, `og/scripts/card.ts` bakes the JSON and the TTFs into the share cards, and `rune/src/lib.rs` embeds them.

## State

The repo keeps no runtime state. Generated files are tracked and have one writer each: `brand/scripts/tokens.ts` writes `brand/tokens.json` and `brand/tailwind-merge.json`, and `astro/scripts/sync-nimbus.ts` writes `astro/nimbus/`.

## Entry points

- Each npm package's `exports` in its `package.json`: `brand/`, `look/` and the themes are CSS, `effect-cli/`, `effect-ui/` and `og/` are modules built into a dist folder by `build:npm`.
- `site/src/main.ts`: Branding's browser entry; `bun run dev` serves it, `bun run build` in `site/` writes the static site to its dist folder.
- `iac/alchemy.run.ts`: the deploy. Root `ci:build` and `ci:deploy` are what Cloudflare Workers Builds runs on a push to `main`.
- `.github/workflows/ci.yml`: the `changes` job decides which of `check` (Bun gate), `rust` (`clap/` crate gate), `rune` and `blood` (each a macOS gate and gallery renders) and `blood-cli` (its gate, on Linux) run, and `mac` whether `rune` and `blood` run on the owner's Mac or GitHub's.
- `.github/workflows/release.yml`: on a push to `main` that changes a `package.json` or `Cargo.toml`, publishes each package to npm and each crate to crates.io whose version is not on its registry yet. Each package has its own version.
- `rune/examples/gallery.rs`: opens the Rune gallery, or renders its scenes to PNGs headless.
- `blood/gallery/main.blood`: opens the Blood gallery, or renders one of its pages to a PNG headless.

## Invariants

- `brand/` depends on nothing here; every other published package may depend on it, and none on a sibling other than `brand/` (`look/` lists `effect-ui/` as a dev dependency, for its test only). The private `site/` and `iac/` are apps and may use any package here.
- Nothing in `astro/nimbus/` is edited by hand; changes go in `astro/theme.css` or the sync script.
- `brand/tokens.json` and `brand/tailwind-merge.json` are never edited by hand.
- `clap/`, `blood-cli/` and `effect-cli/` share glyphs and status lines only through `clap/tests/parity.rs`, `blood-cli/parity_tests.blood` and `effect-cli/test/fixtures/lines.json`, not through a shared package.
- `rune/` never joins the root Cargo workspace.
