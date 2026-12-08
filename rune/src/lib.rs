//! jfa.dev's brand for Rune apps: a rune-kit theme read from `@jfalava/ui-brand`'s tokens and
//! fonts, the brand's type roles, and a few components rune-kit has nothing for.
//!
//! ```
//! # use rune::{Cx, El};
//! # fn _view(cx: &Cx<()>) -> El {
//! let k = jfalava_ui_rune::kit(cx.system_dark());
//! rune_kit::Button::new("Save").build(k)
//! # }
//! # let _ = rune_kit::Button::new("Save").build(jfalava_ui_rune::kit(true));
//! ```
//!
//! Pass [`FONTS`] and [`FAMILIES`] to `AppSpec::fonts` and `AppSpec::families`, so text is set
//! in the brand's faces.

#![forbid(unsafe_code)]

mod components;
mod kbd;
mod settings;
mod tabs;
mod update_badge;

pub use components::{Callout, Mark, Tone, code, command};
pub use kbd::{Kbd, KbdGroup, KbdSize};
pub use settings::{SettingsGroup, SettingsRow};
pub use tabs::Tabs;
pub use update_badge::{UpdateBadge, UpdateState};

use std::sync::OnceLock;

use rune::{Color, El, Family, Span, TextCase, TextStyle, rich, text};
use rune_kit::{Kit, PaletteFocus, PaletteSeed, Radius, SegmentedMetrics, StateColors};
use serde_json::Value;

/// `@jfalava/ui-brand`'s tokens, generated from `brand/tokens.css`: every colour in light and
/// dark with its sRGB hex, the font families and the radius.
pub const TOKENS: &str = include_str!("../../brand/tokens.json");

/// IBM Plex Sans (variable, 100 to 700), Google Sans Code (variable, 300 to 800) and Zilla Slab
/// (400 and 600), Latin and Latin Extended only, for `AppSpec::fonts`. Other scripts fall back to
/// the system's fonts.
pub const FONTS: &[&[u8]] = &[
    include_bytes!("../../brand/ttf/IBMPlexSans-Variable.ttf"),
    include_bytes!("../../brand/ttf/GoogleSansCode-Variable.ttf"),
    include_bytes!("../../brand/ttf/ZillaSlab-Regular.ttf"),
    include_bytes!("../../brand/ttf/ZillaSlab-SemiBold.ttf"),
];

/// `AppSpec::families`: (sans, mono), the brand's `font.sans` and `font.mono`.
pub const FAMILIES: (&str, &str) = ("IBM Plex Sans", "Google Sans Code");

/// The brand's `font.serif`, Zilla Slab, which jfa.dev sets text people type in.
pub const SERIF: Family = Family::Named("Zilla Slab");

/// The kit for one appearance, built from the tokens' `color.light` or `color.dark`. Translucent
/// tokens are resolved for the blend mode of the window building the view
/// (`rune::theme::blends_srgb`), so get it in the view rather than keeping it.
pub fn kit(dark: bool) -> &'static Kit {
    static KITS: [[OnceLock<Kit>; 2]; 2] = [const { [const { OnceLock::new() }; 2] }; 2];
    let srgb = rune::theme::blends_srgb();
    KITS[dark as usize][srgb as usize]
        .get_or_init(|| rune::theme::with_blend(srgb, || build(dark, color(dark, "primary"))))
}

/// [`kit`] with `primary` in place of the tokens' violet: the accents, selection and contrast
/// buttons in another colour, such as an app that tints its accent over time. Built on every
/// call, for the blend mode of the window building the view, so cache what you keep.
pub fn kit_with_primary(dark: bool, primary: Color) -> Kit {
    build(dark, primary)
}

/// `tokens.json`, parsed once.
fn tokens() -> &'static Value {
    static DOC: OnceLock<Value> = OnceLock::new();
    DOC.get_or_init(|| serde_json::from_str(TOKENS).expect("tokens.json is JSON"))
}

/// The colour token `name` (`primary`, not `--jfa-primary`) for one appearance. Panics when
/// `tokens.json` has no such colour.
#[track_caller]
pub fn color(dark: bool, name: &str) -> Color {
    let mode = if dark { "dark" } else { "light" };
    let hex = tokens()["color"][mode][name]["hex"]
        .as_str()
        .unwrap_or_else(|| panic!("tokens.json has no {mode} colour {name:?}"));
    rune::color::hex(hex)
        .unwrap_or_else(|| panic!("tokens.json's {mode} {name:?} is not a hex colour: {hex}"))
}

/// The brand's `--jfa-radius` in points (`0.4rem` is 6.4).
fn radius() -> f32 {
    let rem = tokens()["radius"]
        .as_str()
        .and_then(|r| r.strip_suffix("rem"))
        .and_then(|r| r.parse::<f32>().ok());
    rem.expect("tokens.json's radius is in rem") * 16.0
}

fn build(dark: bool, primary: Color) -> Kit {
    let t = |name: &str| color(dark, name);
    let background = t("background");
    // Translucent tokens (dark's borders) as the browser blends them over the page.
    let solve = |c: Color| rune::theme::for_blend(c, background);
    let mut k = Kit::from_palette_focus(
        PaletteSeed {
            bg: background,
            fg: t("foreground"),
            accent: primary,
        },
        PaletteFocus::Custom(t("ring")),
    );
    // Status tints as astro/theme.css gives Nimbus: the colour at 10% behind, 30% for the edge.
    let state = |name: &str| {
        let solid = t(name);
        StateColors {
            bg: solve(solid.alpha(0.1)),
            fg: solid,
            border: solve(solid.alpha(0.3)),
            icon: solid,
        }
    };
    let c = &mut k.c;
    c.page = background;
    c.bg_deep = t("sidebar");
    c.bg_base = t("card");
    c.layer_01 = t("card");
    c.layer_02 = t("muted");
    c.layer_03 = t("secondary");
    c.bg_button_neutral = t("card");
    c.surface_raised = t("card");
    c.surface_raised_base = t("card");

    c.text_base = t("foreground");
    c.text_strong = t("foreground");
    c.std_text = t("foreground");
    c.icon_base = t("foreground");
    c.std_icon_strong = t("foreground");
    c.text_muted = t("muted-foreground");
    c.text_weak = t("muted-foreground");
    c.icon_muted = t("muted-foreground");
    c.std_icon = t("muted-foreground");
    // The brand has no faint text; jfa.dev's muted at 80%, as rune-kit's neutral theme does.
    let faint = solve(t("muted-foreground").alpha(0.8));
    c.text_faint = faint;
    c.icon_faint = faint;
    c.icon_weaker = faint;

    // The violet: accents, selection, and the contrast buttons (Update, Relaunch, confirms),
    // as jfa.dev's ui-button is.
    let on_primary = t("primary-foreground");
    c.bg_accent = primary;
    c.text_accent = primary;
    c.icon_accent = primary;
    c.border_active = primary;
    c.bg_contrast = primary;
    c.bg_icon_button_contrast = primary;
    c.text_contrast = on_primary;
    c.icon_contrast = on_primary;
    c.submit_fg = on_primary;
    c.submit_icon = on_primary;
    // Switch knobs: white on light's violet track rather than the ink from_palette gives them.
    let knob = if dark { t("foreground") } else { background };
    c.knob = knob;
    c.knob_on = knob;

    c.border_base = solve(t("border"));
    c.border_weak = solve(t("border"));
    c.std_border = solve(t("input"));
    c.border_focus = t("ring");

    c.danger = state("destructive");
    c.success = state("success");
    c.warning = state("warning");

    // shadcn's radii from one --radius, as jfa.dev's rounded-sm/md/lg/xl are.
    let r = radius();
    k.radius = Radius {
        xs: r - 4.0,
        sm: r - 4.0,
        md: r - 2.0,
        lg: r,
        xl: r + 4.0,
    };
    // Segmented controls hold their pills 3 points in from the edge and 3 apart, one even
    // groove, so a hovered pill never touches the selected one; the control's corners are
    // md plus the inset, so the pills' are md, concentric.
    let inset = 3.0;
    k.metrics.segmented = Some(SegmentedMetrics {
        radius: k.radius.md + inset,
        inset,
        gap: inset,
        ..SegmentedMetrics::kit(&k)
    });
    k
}

// TYPE ROLES: brand/classes.css's, at rune-kit's 13-point scale.

/// jfa.dev's `type-label`: mono at 11, uppercase, tracked 0.08em. For field captions, column
/// headers and section headings.
pub const LABEL: TextStyle = TextStyle::new(11.0, 500.0).mono().tracking(0.88).lh(16.0);

/// jfa.dev's `type-page-title`: the sans at 600, uppercase, tracked −0.05em.
pub const PAGE_TITLE: TextStyle = TextStyle::new(22.0, 600.0).tracking(-1.1).lh(24.0);

/// A display title in [`SERIF`] at 600, 34 on 38, tracked −0.02em: a name at the head of a page,
/// such as a companion's.
pub const DISPLAY: TextStyle = TextStyle::new(34.0, 600.0)
    .family(SERIF)
    .tracking(-0.68)
    .lh(38.0);

/// Text set in [`LABEL`] and drawn uppercase, in the muted colour.
pub fn label(k: &Kit, t: impl Into<String>) -> El {
    text(t.into())
        .font(LABEL)
        .text_case(TextCase::Uppercase)
        .color(k.c.text_muted)
}

/// jfa.dev's `type-meta`: secondary text under a title or a row, muted, wrapping.
pub fn meta(k: &Kit, t: impl Into<String>) -> El {
    text(t.into())
        .font(k.ty.caption())
        .color(k.c.text_muted)
        .wrap()
        .w_full()
}

/// `t` in `style` and `ink`, wrapping, with each `` `span` `` drawn as inline code: mono on the
/// raised layer, without the backticks. An unmatched backtick stays as text.
pub fn words(k: &Kit, t: impl Into<String>, style: TextStyle, ink: Color) -> El {
    let quoted = t.into();
    let mut plain = String::with_capacity(quoted.len());
    let mut spans = Vec::new();
    let mut code_from = None;
    for c in quoted.chars() {
        if c != '`' {
            plain.push(c);
            continue;
        }
        match code_from.take() {
            None => code_from = Some(plain.len()),
            Some(start) if start < plain.len() => spans.push(Span {
                bg: Some(k.c.layer_02),
                bg_pad: 2.0,
                ..Span::new(start, plain.len()).mono()
            }),
            Some(_) => {}
        }
    }
    if let Some(start) = code_from {
        plain.insert(start, '`');
    }
    rich(plain, spans).font(style).color(ink).w_full()
}

/// A page's title in [`PAGE_TITLE`], drawn uppercase.
pub fn page_title(k: &Kit, t: impl Into<String>) -> El {
    text(t.into())
        .font(PAGE_TITLE)
        .text_case(TextCase::Uppercase)
        .color(k.c.text_base)
}

/// A display title in [`DISPLAY`], in the case it is given.
pub fn display(k: &Kit, t: impl Into<String>) -> El {
    text(t.into()).font(DISPLAY).color(k.c.text_base)
}

/// The type for text people type, in [`SERIF`]: `TextInput::text_style(jfalava_ui_rune::input(k))`.
pub fn input(k: &Kit) -> TextStyle {
    k.ty.body.family(SERIF).lh(16.0)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn both_appearances_build_from_the_tokens() {
        for dark in [false, true] {
            let k = kit(dark);
            assert_eq!(k.dark, dark);
            // Each from a different token, so a field read from the wrong one shows.
            assert_eq!(k.c.page, color(dark, "background"));
            assert_eq!(k.c.text_base, color(dark, "foreground"));
            assert_eq!(k.c.text_muted, color(dark, "muted-foreground"));
            assert_eq!(k.c.layer_02, color(dark, "muted"));
            assert_eq!(k.c.bg_contrast, color(dark, "primary"));
            assert_eq!(k.c.text_contrast, color(dark, "primary-foreground"));
            assert_eq!(k.c.danger.fg, color(dark, "destructive"));
            assert_eq!(k.c.border_focus, color(dark, "ring"));
        }
        // From tokens.json, not this crate: the violet, and dark's lighter one.
        assert_eq!(kit(false).c.bg_accent.hex(), "#4f39f6ff");
        assert_eq!(kit(true).c.bg_accent.hex(), "#7c86ffff");
        assert_eq!(kit(false).radius.lg, 6.4, "--jfa-radius is 0.4rem");
    }

    #[test]
    fn a_kit_with_another_primary_changes_only_the_accents() {
        let blue = rune::color::hex("#0260cf").expect("hex");
        let (k, base) = (kit_with_primary(false, blue), kit(false));
        assert_eq!(k.c.bg_accent, blue);
        assert_eq!(k.c.bg_contrast, blue);
        assert_eq!(k.c.border_active, blue);
        assert_ne!(base.c.bg_accent, blue);
        assert_eq!(k.c.page, base.c.page);
        assert_eq!(k.c.text_contrast, base.c.text_contrast);
        assert_eq!(k.c.danger.fg, base.c.danger.fg);
    }

    #[test]
    #[should_panic(expected = "no light colour \"not-a-token\"")]
    fn an_unknown_token_panics() {
        color(false, "not-a-token");
    }

    #[test]
    fn the_families_are_the_tokens_and_the_fonts_name_them() {
        let font = &tokens()["font"];
        assert_eq!(FAMILIES.0, font["sans"]["family"]);
        assert_eq!(FAMILIES.1, font["mono"]["family"]);
        assert_eq!(
            SERIF,
            Family::Named(font["serif"]["family"].as_str().unwrap())
        );
        let named = |bytes: &[u8], family: &str| {
            // The name table stores names in UTF-16BE on Windows and Unicode platforms.
            let utf16: Vec<u8> = family.encode_utf16().flat_map(u16::to_be_bytes).collect();
            bytes.windows(utf16.len()).any(|w| w == utf16)
        };
        for (bytes, family) in
            FONTS
                .iter()
                .zip([FAMILIES.0, FAMILIES.1, "Zilla Slab", "Zilla Slab"])
        {
            assert_eq!(
                bytes[..4],
                [0, 1, 0, 0],
                "a TrueType font, not woff2 or CFF"
            );
            assert!(named(bytes, family), "the font is {family}");
        }
    }
}
