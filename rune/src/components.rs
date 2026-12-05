//! Small pieces rune-kit has nothing that looks right for: a boxed note, a pill, a code block
//! and a command to copy.

use rune::{Color, El, TextStyle, Tx, col, row, text};
use rune_kit::{ControlSize, IconButton, IconButtonVariant, Kit, glyphs};

/// A tone for [`Callout`] and [`Mark`].
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Tone {
    /// The card with its border.
    #[default]
    Neutral,
    /// A quiet fill with no border.
    Subtle,
    /// The brand's violet.
    Accent,
    Success,
    Warning,
    Danger,
}

impl Tone {
    /// (fill, border, ink). The colours are tints, as `astro/theme.css` gives Nimbus's statuses.
    fn colors(self, k: &Kit) -> (Color, Option<Color>, Color) {
        let c = &k.c;
        let tint = |solid: Color| (k.alpha(solid, 0.1), Some(k.alpha(solid, 0.3)), solid);
        match self {
            Tone::Neutral => (c.layer_01, Some(c.border_weak), c.text_base),
            Tone::Subtle => (c.layer_02, None, c.text_muted),
            Tone::Accent => tint(c.text_accent),
            Tone::Success => (c.success.bg, Some(c.success.border), c.success.fg),
            Tone::Warning => (c.warning.bg, Some(c.warning.border), c.warning.fg),
            Tone::Danger => (c.danger.bg, Some(c.danger.border), c.danger.fg),
        }
    }
}

/// A boxed note: `Callout::new(Tone::Warning).text(k, "Frozen by the doctor.").build(k)`. What
/// [`build`](Callout::build) returns is a column, so more children and a key can follow.
#[derive(Default)]
pub struct Callout {
    tone: Tone,
    children: Vec<El>,
}

impl Callout {
    pub fn new(tone: Tone) -> Callout {
        Callout {
            tone,
            children: Vec::new(),
        }
    }

    /// A paragraph in the tone's ink.
    pub fn text(mut self, k: &Kit, t: impl Into<String>) -> Self {
        let (_, _, ink) = self.tone.colors(k);
        let ink = if self.tone == Tone::Subtle {
            k.c.text_base
        } else {
            ink
        };
        self.children
            .push(text(t.into()).font(k.ty.ui).color(ink).wrap().w_full());
        self
    }

    pub fn child(mut self, e: El) -> Self {
        self.children.push(e);
        self
    }

    pub fn build(self, k: &Kit) -> El {
        let (fill, border, _) = self.tone.colors(k);
        let e = col()
            .w_full()
            .px(12.0)
            .py(10.0)
            .gap(8.0)
            .radius(k.radius.md)
            .fill(fill)
            .children(self.children);
        match border {
            Some(b) => e.border(1.0, b),
            None => e,
        }
    }
}

/// A small pill for a state or a kind: `Mark::new("vivid").tone(Tone::Accent).build(k)`.
pub struct Mark {
    label: String,
    tone: Tone,
}

impl Mark {
    pub fn new(label: impl Into<String>) -> Mark {
        Mark {
            label: label.into(),
            tone: Tone::Neutral,
        }
    }

    pub fn tone(mut self, tone: Tone) -> Self {
        self.tone = tone;
        self
    }

    pub fn build(self, k: &Kit) -> El {
        let (fill, border, ink) = self.tone.colors(k);
        let (fill, ink) = match self.tone {
            Tone::Neutral => (k.c.layer_02, k.c.text_muted),
            _ => (fill, ink),
        };
        let e = row()
            .role("status")
            .label(self.label.clone())
            .h(18.0)
            .px(7.0)
            .center()
            .radius(9.0)
            .fill(fill)
            .child(
                text(self.label)
                    .font(TextStyle {
                        line_height: 12.0,
                        ..k.ty.small_medium
                    })
                    .color(ink)
                    .a11y_hidden(),
            );
        match border {
            Some(b) => e.border(0.5, b),
            None => e,
        }
    }
}

/// A command, a path or a program's output: mono on the muted surface, wrapping anywhere, which
/// can be selected and copied.
pub fn code(k: &Kit, t: impl Into<String>) -> El {
    row()
        .w_full()
        .padding(10.0)
        .radius(k.radius.md)
        .fill(k.c.layer_02)
        .child(
            text(t.into())
                .font(k.ty.mono)
                .color(k.c.text_base)
                .wrap_anywhere()
                .selectable(true)
                .selection_color(k.selection())
                .w_full(),
        )
}

/// A command to run: [`code`]'s mono on the muted surface, with a button at its right that
/// copies the whole command, so it can be pasted into a terminal without picking it out of a
/// sentence. `S` is the app's state, whose handlers the button runs among.
pub fn command<S: 'static>(k: &Kit, t: impl Into<String>) -> El {
    let t = t.into();
    let copied = t.clone();
    row()
        .w_full()
        .padding(4.0)
        .pl(10.0)
        .gap(8.0)
        .center_y()
        .radius(k.radius.md)
        .fill(k.c.layer_02)
        .child(
            text(t)
                .font(k.ty.mono)
                .color(k.c.text_base)
                .wrap_anywhere()
                .selectable(true)
                .selection_color(k.selection())
                .grow(1.0)
                .shrink(),
        )
        .child(
            IconButton::new(&glyphs::COPY)
                .variant(IconButtonVariant::GhostMuted)
                .control_size(ControlSize::Small)
                .label("Copy the command")
                .on_press_tx(move |_: &mut S, tx: &mut Tx| tx.copy(copied.clone()))
                .build(k)
                .key("copy"),
        )
}

#[cfg(test)]
mod tests {
    use super::*;
    use rune::{Cx, Env, Runtime};

    const LINE: &str = "scp -3 -r oci-box:/home/jfa/kestrel-move-20261205101112 nas:";

    fn view(_: &(), _: &mut Cx<()>) -> El {
        let k = crate::kit(false);
        col()
            .w_full()
            .padding(16.0)
            .child(command::<()>(k, LINE).key("line"))
    }

    #[test]
    fn the_button_copies_the_whole_command() {
        let clipboard = rune::clipboard::memory();
        let mut rt = Runtime::new((), view, (360.0, 200.0), Env::new(false, 1.0));
        rt.use_clipboard(&clipboard);
        rt.frame(0.0);
        let (x, y) = rt.find("line/copy").expect("the copy button");
        rt.pointer_down(x, y);
        rt.pointer_up(x, y);
        rt.frame(1.0 / 60.0);
        assert_eq!(clipboard.text().as_deref().map(String::as_str), Some(LINE));
        // In a narrow window the command wraps, and the button stays at its right.
        let line = rt.presented("line").unwrap().0;
        let button = rt.presented("line/copy").unwrap().0;
        assert!(line[3] > 32.0, "the command wraps: {line:?}");
        assert!(button[0] + button[2] <= line[0] + line[2]);
    }
}
