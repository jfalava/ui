//! How this process's output looks: which streams get marks and colours, and
//! which glyph set draws them. Plain until the binary calls [`start`], so
//! tests and library callers write plain lines.

use crate::glyphs::{self, GlyphSet, GlyphSetting};
use crate::paint::Paint;
use crate::status;
use crate::style::Ui;
use std::io::{IsTerminal, Write};
use std::sync::OnceLock;

/// What stdout and stderr each get.
#[derive(Debug, Clone, Copy)]
pub struct Look {
    pub out: Paint,
    pub err: Paint,
    setting: GlyphSetting,
}

static LOOK: OnceLock<Look> = OnceLock::new();
static GLYPHS: OnceLock<GlyphSet> = OnceLock::new();

/// Sets how this process's output looks, from the streams and the
/// environment. `setting` is the program's own, such as a config file's.
/// Only the first call counts.
pub fn start(setting: GlyphSetting) {
    let var = |name| std::env::var(name).ok();
    let (term, no_color) = (var("TERM"), var("NO_COLOR"));
    let paint = |terminal| Paint::of(terminal, term.as_deref(), no_color.as_deref());
    let _ = LOOK.set(Look {
        out: paint(std::io::stdout().is_terminal()),
        err: paint(std::io::stderr().is_terminal()),
        setting,
    });
}

/// This process's look.
pub fn look() -> Look {
    LOOK.get().copied().unwrap_or(Look {
        out: Paint::PLAIN,
        err: Paint::PLAIN,
        setting: GlyphSetting::Auto,
    })
}

/// The glyph set this process draws with. Worked out once, and only when
/// something is about to be marked: it may look through the font directories.
pub fn glyph_set() -> GlyphSet {
    *GLYPHS.get_or_init(|| {
        glyphs::detect(
            look().setting,
            |name| std::env::var(name).ok(),
            &glyphs::font_dirs(),
        )
    })
}

/// Lines for a stream painted `paint`: in this process's glyph set where the
/// stream takes marks, and in ASCII where it is piped, for the agents and
/// logs that read it.
pub fn ui(paint: Paint) -> Ui {
    let set = if paint.marks {
        glyph_set()
    } else {
        GlyphSet::Ascii
    };
    Ui::new(set, paint)
}

/// Writes a line to stderr, above the live row if one is up.
pub fn log(line: &str) {
    status::session().above(|| match LOOK.get() {
        Some(_) => write_line(std::io::stderr().lock(), line),
        None => eprintln!("{line}"),
    });
}

/// Writes a line to stdout, above the live row if one is up.
pub fn print(line: &str) {
    status::session().above(|| match LOOK.get() {
        Some(_) => write_line(std::io::stdout().lock(), line),
        None => println!("{line}"),
    });
}

/// How a binary that called [`start`] writes a line: a reader that went away,
/// as `head` does after its lines, is not this program's failure, so the line
/// is dropped where `println!` would panic. Before [`start`] the macros write
/// it, since they are what a test harness captures.
fn write_line(mut stream: impl Write, line: &str) {
    let _ = writeln!(stream, "{line}");
}

/// A stream written above the live row: each write takes the row away, writes,
/// and puts it back.
pub struct Above<W>(pub W);

impl<W: Write> Write for Above<W> {
    fn write(&mut self, buf: &[u8]) -> std::io::Result<usize> {
        status::session().above(|| self.0.write(buf))
    }

    fn flush(&mut self) -> std::io::Result<()> {
        self.0.flush()
    }
}
