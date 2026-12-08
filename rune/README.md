# jfalava-ui-rune

jfa.dev's brand for [Rune](https://github.com/anomalyco/rune) apps, the native counterpart of
`@jfalava/ui-brand` and `@jfalava/ui-astro`. It is a rune-kit theme, shaped like Rune's own
`themes/opencode`, plus a few components rune-kit has nothing for:

- `kit(dark)`: a `rune_kit::Kit` built from `../brand/tokens.json`, light or dark. Every
  rune-kit component reads it, so they all take the brand's colours, radius and focus ring.
  Contrast buttons (`ButtonVariant::Contrast`) are the brand's violet, as jfa.dev's buttons are.
- `kit_with_primary(dark, primary)`: the same kit with another colour in place of the violet,
  for an app that tints its accent. It builds on every call, so cache what you keep.
- `FONTS` and `FAMILIES` for `AppSpec::fonts` and `AppSpec::families`: IBM Plex Sans and Google
  Sans Code, variable, and `SERIF` (Zilla Slab) for text people type, as TTF from
  `../brand/ttf/`, Latin and Latin Extended only. The type scale stays rune-kit's 13-point one.
- Type roles from `brand/classes.css`: `label` (mono 11, uppercase, tracked), `meta`,
  `page_title`, and `input(k)` for `TextInput::text_style`. `LABEL` and `PAGE_TITLE` are the
  `TextStyle`s `label` and `page_title` set, for text built another way.
- `display`: a name at the head of a page in Zilla Slab, 34 on 38 at 600, in the case it is
  given. `DISPLAY` is its `TextStyle`.
- `color(dark, name)` for any other brand colour (`color(true, "sidebar")`), and `TOKENS`, the
  raw `tokens.json`.
- `UpdateBadge`: a pill pinned to the window's bottom right that offers a newer release, shows the
  download and install at work, and says how it went (`UpdateState`).
- `SettingsGroup` and `SettingsRow`: settings as macOS draws them, an optional heading above a
  surface of rows split by hairlines. A row has a title and, optionally, a muted description
  that wraps, a leading element on the title's line (a status dot) and a control on the right.
- `Tabs`: jfa.dev's underline tabs, plain labels on a hairline across the page with the selected
  one over an accent underline, and rune-kit's tab roles and keys.
- `Kbd` and `KbdGroup`: jfa.dev's keyboard keys, a mono chip per key on the muted surface, at
  the default 24-point size or `KbdSize::Small`. A group reads as one name, "Control Command S"
  for ⌃ ⌘ S.
- `Callout` (a boxed note in a `Tone`), `Mark` (a small pill), `code` (mono on the muted
  surface, selectable) and `command` (`code` with a button that copies the whole command).

## Use it

The crate is not on crates.io, since Rune is not. Take it from git at a commit, and declare Rune
yourself at the rev this crate's `Cargo.toml` names, with Rune's `[patch.crates-io]` list copied
from that rev:

```toml
[dependencies]
jfalava-ui-rune = { git = "https://github.com/jfalava/ui", rev = "<sha>" }
rune = { git = "https://github.com/anomalyco/rune", rev = "e821b305da3f5955a15e6a74e39e15c20fbdd67e" }
rune-kit = { git = "https://github.com/anomalyco/rune", rev = "e821b305da3f5955a15e6a74e39e15c20fbdd67e" }
```

Rune is a peer dependency in all but name: the crate does not re-export it, and the two revs
must be the same. Two revs are two copies of every Rune crate, and the build then fails with
errors such as ``expected `rune_kit::Kit`, found `rune_kit::Kit` ``. Cargo gives no warning
first, so an app should check that its `Cargo.lock` has one `rune` source. A `[patch]` cannot
move this crate's rev of Rune, because Cargo refuses a patch to the same source.

```rust,ignore
fn view(s: &State, cx: &mut Cx<State>) -> El {
    let k = jfalava_ui_rune::kit(cx.system_dark());
    // ...
}

AppSpec {
    fonts: jfalava_ui_rune::FONTS,
    families: jfalava_ui_rune::FAMILIES,
    ..AppSpec::new("app", (1100.0, 720.0), init, view)
}
```

The crate reads `../brand/tokens.json` and `../brand/ttf/` at compile time, so a token changed in
`brand/tokens.css` (then `bun run tokens`) reaches an app at the next rev it pins, with no Rust
edit.

## Develop

This folder is a Cargo workspace of its own, excluded from the root one, so Rune's wgpu and winit
stay out of the root lockfile and its Linux CI. From `rune/`:

- `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings` and `cargo test`.
- `cargo run --example gallery` opens every component; debug builds render it headless with
  `--snap out.png --scene components --size 760x960 --theme dark`, and `--list-scenes` names a
  scene for each state of the update badge and `settings`, a page of grouped settings.

When bumping Rune, change the rev in `Cargo.toml` everywhere it appears, copy the
`[patch.crates-io]` list from that rev's `Cargo.toml`, check that `cargo build` reports no unused
patch, and bump every app that uses this crate to the same rev.

## License

The code is MIT (`LICENSE`). The fonts it embeds are under the SIL Open Font License 1.1, with
the texts in `../brand/LICENSES/`.
