//! The shared text vocabulary: status lines, keys, hashes, headings and hints,
//! as `@jfalava/ui-effect-cli`'s `makeUi` writes them.

use crate::glyphs::{GlyphSet, Glyphs};
use crate::paint::{BLUE, BOLD, CYAN, DIM, GREEN, Paint, RED, YELLOW};
use clap::builder::styling::Style;

/// Lines for one stream, in one glyph set.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Ui {
    pub glyphs: &'static Glyphs,
    pub paint: Paint,
}

impl Ui {
    pub fn new(set: GlyphSet, paint: Paint) -> Self {
        Self {
            glyphs: set.glyphs(),
            paint,
        }
    }

    /// `✓ Saved`: what a command did.
    pub fn success(&self, message: &str) -> String {
        format!("{} {message}", self.paint.paint(GREEN, self.glyphs.success))
    }

    pub fn key(&self, value: &str) -> String {
        self.paint.paint(CYAN, value)
    }

    pub fn hash(&self, value: &str) -> String {
        self.paint.paint(YELLOW, value)
    }

    pub fn muted(&self, value: &str) -> String {
        self.paint.paint(DIM, value)
    }

    pub fn heading(&self, value: &str) -> String {
        self.paint.paint(BOLD, value)
    }

    /// Status lines indent two columns; later lines align under the text.
    pub fn info(&self, message: &str) -> String {
        self.status_line(self.glyphs.info, CYAN, message)
    }

    pub fn note(&self, message: &str) -> String {
        self.status_line(self.glyphs.note, BLUE, message)
    }

    pub fn warning(&self, message: &str) -> String {
        self.status_line(self.glyphs.warning, YELLOW, message)
    }

    pub fn error(&self, message: &str) -> String {
        self.status_line(self.glyphs.error, RED, message)
    }

    /// A failed command's headline, such as `✗ remote setup failed`.
    pub fn failed(&self, title: &str) -> String {
        let headline = format!("{} {title}", self.glyphs.failure);
        self.paint.paint(RED.bold(), &headline)
    }

    /// `  Hint  <text>`, the next step after a failure.
    pub fn hint(&self, text: &str) -> String {
        format!("  {}  {text}", self.paint.paint(DIM, "Hint"))
    }

    fn status_line(&self, icon: &str, style: Style, message: &str) -> String {
        let message = message.replace("\r\n", "\n").replace('\r', "\n");
        let icon = self.paint.paint(style, icon);
        message
            .trim_end_matches('\n')
            .split('\n')
            .enumerate()
            .map(|(index, line)| match index {
                0 => format!("  {icon} {line}"),
                _ => format!("    {line}"),
            })
            .collect::<Vec<_>>()
            .join("\n")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const COLOR: Paint = Paint {
        marks: true,
        color: true,
    };

    #[test]
    fn status_lines_indent_and_align_later_lines_under_the_text() {
        let ui = Ui::new(GlyphSet::Nerd, Paint::PLAIN);
        assert_eq!(
            ui.warning("Warning: apt could not refresh\r\nSome index files were ignored.\r\n"),
            "  \u{f002a} Warning: apt could not refresh\n    Some index files were ignored."
        );
        // A lone CR is a line break too, and an empty message is still a line.
        assert_eq!(ui.info("a\rb"), "  \u{f02fc} a\n    b");
        assert_eq!(ui.info(""), "  \u{f02fc} ");
    }

    #[test]
    fn colour_wraps_only_the_mark() {
        let ui = Ui::new(GlyphSet::Unicode, COLOR);
        assert_eq!(ui.success("Saved"), "\x1b[32m✓\x1b[0m Saved");
        assert_eq!(ui.error("no\nway"), "  \x1b[31m✗\x1b[0m no\n    way");
        assert_eq!(ui.hint("Pass --url."), "  \x1b[2mHint\x1b[0m  Pass --url.");
        assert_eq!(ui.failed("boom"), "\x1b[1m\x1b[31m✗ boom\x1b[0m");
        assert_eq!(ui.key("k"), "\x1b[36mk\x1b[0m");
    }
}
