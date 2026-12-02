//! What one stream gets beyond the plain line, and the colours it is drawn in.
//! The colours are the 16 ANSI ones, so the terminal's theme decides the
//! shades, as it does for `@jfalava/ui-effect-cli`.

use clap::builder::styling::{AnsiColor, Style};

pub const GREEN: Style = AnsiColor::Green.on_default();
pub const YELLOW: Style = AnsiColor::Yellow.on_default();
pub const RED: Style = AnsiColor::Red.on_default();
pub const CYAN: Style = AnsiColor::Cyan.on_default();
pub const BLUE: Style = AnsiColor::Blue.on_default();
pub const BOLD: Style = Style::new().bold();
pub const DIM: Style = Style::new().dimmed();

/// What one stream gets beyond the plain line.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct Paint {
    /// Marks before lines: the stream is a terminal that draws them.
    pub marks: bool,
    /// Colours as well: `NO_COLOR` isn't set.
    pub color: bool,
}

impl Paint {
    pub const PLAIN: Self = Self {
        marks: false,
        color: false,
    };

    /// For a stream, from whether it is a terminal, `TERM` and `NO_COLOR`.
    pub fn of(terminal: bool, term: Option<&str>, no_color: Option<&str>) -> Self {
        let marks = terminal && term != Some("dumb");
        Self {
            marks,
            // https://no-color.org: set and not empty, whatever it holds.
            color: marks && no_color.is_none_or(str::is_empty),
        }
    }

    /// `text` in `style`, or as it is where there is no colour.
    pub fn paint(self, style: Style, text: &str) -> String {
        if self.color {
            format!("{style}{text}{style:#}")
        } else {
            text.to_owned()
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const COLOR: Paint = Paint {
        marks: true,
        color: true,
    };
    const MARKS: Paint = Paint {
        marks: true,
        color: false,
    };

    #[test]
    fn a_stream_is_marked_on_a_terminal_and_colored_unless_no_color_is_set() {
        assert_eq!(Paint::of(true, Some("xterm-256color"), None), COLOR);
        // An empty NO_COLOR is no NO_COLOR.
        assert_eq!(Paint::of(true, None, Some("")), COLOR);
        assert_eq!(Paint::of(true, Some("xterm-256color"), Some("1")), MARKS);
        assert_eq!(Paint::of(true, Some("dumb"), None), Paint::PLAIN);
        assert_eq!(Paint::of(false, Some("xterm-256color"), None), Paint::PLAIN);

        assert_eq!(COLOR.paint(GREEN, "ok"), "\x1b[32mok\x1b[0m");
        assert_eq!(MARKS.paint(GREEN, "ok"), "ok");
    }
}
