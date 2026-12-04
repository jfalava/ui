//! Keyboard keys, as jfa.dev's `Kbd` and `KbdGroup` draw them: a chip per key in the mono face,
//! on the muted surface with a border.

use rune::{El, TextStyle, row, text};
use rune_kit::Kit;

/// The chips' size: jfa.dev's default and `sm`.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum KbdSize {
    /// 24 points tall and at least 24 wide, 11-point text (`text-kbd`).
    #[default]
    Default,
    /// 20 points tall and at least 20 wide, 10-point text (`text-kbd-xs`).
    Small,
}

impl KbdSize {
    /// (height and minimum width, side padding, text size).
    fn metrics(self) -> (f32, f32, f32) {
        match self {
            KbdSize::Default => (24.0, 6.0, 11.0),
            KbdSize::Small => (20.0, 4.0, 10.0),
        }
    }
}

/// How a screen reader says a key: `⌘` is "Command", `S` stays "S".
fn spoken(key: &str) -> &str {
    match key {
        "⌘" => "Command",
        "⌃" => "Control",
        "⌥" => "Option",
        "⇧" => "Shift",
        "↵" | "⏎" | "↩" => "Return",
        "⌫" => "Delete",
        "⌦" => "Forward Delete",
        "⎋" => "Escape",
        "⇥" => "Tab",
        "␣" => "Space",
        "←" => "Left Arrow",
        "→" => "Right Arrow",
        "↑" => "Up Arrow",
        "↓" => "Down Arrow",
        "+" => "Plus",
        "−" | "-" => "Minus",
        "," => "Comma",
        "." => "Period",
        _ => key,
    }
}

/// One key's chip: mono at medium weight, tracked 0.025em, centred, at least as wide as it is
/// tall. Its text is hidden from accessibility; the chip carries the spoken name.
fn chip(k: &Kit, key: &str, size: KbdSize) -> El {
    let (h, pad, pt) = size.metrics();
    row()
        .h(h)
        .min_w(h)
        .px(pad)
        .center()
        .radius(k.radius.md)
        .fill(k.c.layer_02)
        .border(1.0, k.c.border_base)
        .child(
            text(key.to_owned())
                .key("glyph")
                .font(TextStyle::new(pt, 500.0).mono().tracking(pt * 0.025).lh(pt))
                .color(k.c.text_muted)
                .a11y_hidden(),
        )
}

/// A key: `Kbd::new("Esc").build(k)`, or `.size(KbdSize::Small)`. For a shortcut of several
/// keys use [`KbdGroup`], which a screen reader reads as one.
pub struct Kbd {
    key: String,
    size: KbdSize,
}

impl Kbd {
    pub fn new(key: impl Into<String>) -> Kbd {
        Kbd {
            key: key.into(),
            size: KbdSize::Default,
        }
    }

    pub fn size(mut self, size: KbdSize) -> Self {
        self.size = size;
        self
    }

    pub fn build(self, k: &Kit) -> El {
        chip(k, &self.key, self.size)
            .role("group")
            .label(spoken(&self.key).to_owned())
    }
}

/// A shortcut, a chip per key 4 points apart: `KbdGroup::new(["⌃", "⌘", "S"]).build(k)`. A screen
/// reader reads it as one name, "Control Command S" from the keys unless
/// [`label`](KbdGroup::label) gives another. It centres itself on a row's height, so it can be a
/// `SettingsRow::control` or trail a sidebar row. In a column the same alignment centres it
/// across the column's width, so put it in a row there.
pub struct KbdGroup {
    keys: Vec<String>,
    size: KbdSize,
    label: Option<String>,
}

impl KbdGroup {
    pub fn new(keys: impl IntoIterator<Item = impl Into<String>>) -> KbdGroup {
        KbdGroup {
            keys: keys.into_iter().map(Into::into).collect(),
            size: KbdSize::Default,
            label: None,
        }
    }

    pub fn size(mut self, size: KbdSize) -> Self {
        self.size = size;
        self
    }

    /// The accessible name in place of the keys' spoken names.
    pub fn label(mut self, name: impl Into<String>) -> Self {
        self.label = Some(name.into());
        self
    }

    pub fn build(self, k: &Kit) -> El {
        let label = self.label.unwrap_or_else(|| {
            let words: Vec<&str> = self.keys.iter().map(|key| spoken(key)).collect();
            words.join(" ")
        });
        row()
            .role("group")
            .label(label)
            .gap(4.0)
            .center_y()
            .self_center()
            .children(self.keys.iter().enumerate().map(|(i, key)| {
                chip(k, key, self.size)
                    .key(format!("key-{i}"))
                    .a11y_hidden()
            }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use rune::{Cx, Env, Runtime, col};

    /// The view, with `dark` as its state so one runtime per theme builds it.
    fn view(dark: &bool, _: &mut Cx<bool>) -> El {
        let k = crate::kit(*dark);
        col()
            .padding(20.0)
            .gap(12.0)
            .items_start()
            .child(Kbd::new("⌘").build(k).key("cmd"))
            .child(Kbd::new("Esc").build(k).key("esc"))
            .child(Kbd::new("⌘").size(KbdSize::Small).build(k).key("cmd-sm"))
            .child(Kbd::new("Esc").size(KbdSize::Small).build(k).key("esc-sm"))
            .child(KbdGroup::new(["⌃", "⌘", "S"]).build(k).key("save"))
            .child(
                KbdGroup::new(["⌘", ","])
                    .size(KbdSize::Small)
                    .label("Open Settings")
                    .build(k)
                    .key("settings"),
            )
    }

    fn runtime(dark: bool) -> Runtime<bool> {
        let mut rt = Runtime::new(dark, view, (400.0, 400.0), Env::new(dark, 1.0));
        rt.frame(0.0);
        rt
    }

    fn rect(rt: &Runtime<bool>, key: &str) -> [f32; 4] {
        rt.presented(key).unwrap_or_else(|| panic!("no {key}")).0
    }

    #[test]
    fn each_size_has_its_height_and_a_glyph_is_square_while_a_word_grows() {
        let rt = runtime(true);
        for (glyph, word, side) in [("cmd", "esc", 24.0), ("cmd-sm", "esc-sm", 20.0)] {
            let g = rect(&rt, glyph);
            assert_eq!(
                [g[2], g[3]],
                [side, side],
                "{glyph} is a {side}-point square"
            );
            let w = rect(&rt, word);
            assert_eq!(w[3], side, "{word} is {side} tall");
            assert!(w[2] > side + 4.0, "{word} grows past its minimum: {w:?}");
        }
        // Padding differs by size: the same word is wider in the default chip by more than
        // its slightly larger type alone.
        assert!(rect(&rt, "esc")[2] > rect(&rt, "esc-sm")[2]);
    }

    #[test]
    fn a_groups_keys_sit_4_points_apart() {
        let rt = runtime(true);
        let keys: Vec<_> = (0..3)
            .map(|i| rect(&rt, &format!("save/key-{i}")))
            .collect();
        for pair in keys.windows(2) {
            assert_eq!(pair[1][0] - (pair[0][0] + pair[0][2]), 4.0);
            assert_eq!(pair[1][1], pair[0][1], "on one line");
        }
        assert_eq!(
            rect(&rt, "settings/key-0")[3],
            20.0,
            "a small group has small keys"
        );
    }

    #[test]
    fn a_group_centres_itself_on_a_taller_row() {
        // A row that aligns its children to the top, as a sidebar row with a two-line title might.
        let mut rt = Runtime::new(
            (),
            |_: &(), _: &mut Cx<()>| {
                let k = crate::kit(true);
                row()
                    .key("row")
                    .h(44.0)
                    .items_start()
                    .child(text("Settings"))
                    .child(KbdGroup::new(["⌘", ","]).build(k).key("shortcut"))
            },
            (400.0, 100.0),
            Env::new(true, 1.0),
        );
        rt.frame(0.0);
        let row = rt.presented("row").unwrap().0;
        let group = rt.presented("shortcut").unwrap().0;
        assert_eq!(group[1] + group[3] / 2.0, row[1] + row[3] / 2.0);
    }

    #[test]
    fn a_group_is_read_as_one_name() {
        let rt = runtime(true);
        let tree = rt.accessibility_json().to_string();
        assert!(tree.contains("\"Control Command S\""), "{tree}");
        assert!(tree.contains("\"Open Settings\""), "an explicit label wins");
        assert!(tree.contains("\"Command\""), "a lone key says its name");
        // The glyphs themselves are not read out one by one.
        assert!(!tree.contains("\"⌃\""), "{tree}");
        assert!(!tree.contains("\"⌘\""), "{tree}");
    }

    #[test]
    fn the_colours_follow_the_theme() {
        for dark in [false, true] {
            let rt = runtime(dark);
            let el = rt
                .elements()
                .into_iter()
                .find(|e| e.key.as_deref() == Some("cmd"))
                .expect("the chip");
            // The first glyph is the "cmd" chip's.
            let glyph = rt
                .elements()
                .into_iter()
                .find(|e| e.key.as_deref() == Some("glyph"))
                .expect("the glyph");
            assert_eq!(el.fill, crate::color(dark, "muted"), "dark {dark}");
            assert_eq!(el.border_color, Some(crate::kit(dark).c.border_base));
            assert_eq!(
                glyph.text_color,
                Some(crate::color(dark, "muted-foreground"))
            );
        }
        assert_ne!(crate::color(false, "muted"), crate::color(true, "muted"));
    }
}
