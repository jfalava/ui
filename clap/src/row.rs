//! The live row a person watching the terminal sees: a spinner beside the
//! step's name with how far it is and how long it has taken, and a line of
//! detail under it. The [`Session`](crate::status::Session) draws it from the
//! same calls that report program status, so the two never disagree.

use crate::glyphs::GlyphSet;
use crate::paint::{BOLD, CYAN, DIM, Paint};
use crate::status::Amount;
use indicatif::{ProgressBar, ProgressDrawTarget, ProgressState, ProgressStyle};
use std::fmt::Write as _;
use std::time::Duration;

const SPINNER: &[&str] = &["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏", " "];
const ASCII_SPINNER: &[&str] = &["|", "/", "-", "\\", " "];

/// The live row. Each step gets a bar of its own, so its time starts at 0.
pub struct Row {
    target: fn() -> ProgressDrawTarget,
    paint: Paint,
    /// Asked when a row is first drawn: the answer may take a look through
    /// the font directories, which a command with no row never needs.
    glyphs: fn() -> GlyphSet,
    bar: Option<ProgressBar>,
    label: String,
    detailed: bool,
}

impl Row {
    pub fn new(target: fn() -> ProgressDrawTarget, paint: Paint, glyphs: fn() -> GlyphSet) -> Self {
        Self {
            target,
            paint,
            glyphs,
            bar: None,
            label: String::new(),
            detailed: false,
        }
    }

    /// Draws the step, or changes what the row says if it is this step's.
    pub fn show(&mut self, label: &str, amount: Option<Amount>, detail: Option<&str>) {
        if self.label != label {
            self.clear();
        }
        let detailed = detail.is_some();
        let fresh = self.bar.is_none();
        let bar = self.bar.get_or_insert_with(|| {
            self.label = label.to_owned();
            ProgressBar::with_draw_target(None, (self.target)())
        });
        // The words before the style that shows them: a detail line is never
        // drawn empty.
        bar.set_prefix(header(label, amount, self.paint));
        bar.set_message(detail.unwrap_or_default().to_owned());
        if fresh || detailed != self.detailed {
            self.detailed = detailed;
            bar.set_style(style(detailed, self.paint, (self.glyphs)()));
        }
        if fresh {
            bar.enable_steady_tick(Duration::from_millis(100));
        }
    }

    /// Takes the row off the screen.
    pub fn clear(&mut self) {
        if let Some(bar) = self.bar.take() {
            bar.finish_and_clear();
        }
        self.label.clear();
    }

    /// The bar on screen, if one is.
    pub fn bar(&self) -> Option<ProgressBar> {
        self.bar.clone()
    }
}

/// The row's template: the step and its time, and under it the detail, cut
/// to the terminal's width, as it may be a provider's error. With Nerd Font
/// symbols the row is marked with the activity and detail glyphs, as
/// `@jfalava/ui-effect-cli`'s progress region is; the time going up says it
/// is alive.
fn template(detailed: bool, paint: Paint, set: GlyphSet) -> String {
    let glyphs = set.glyphs();
    let (lead, cog) = match set {
        GlyphSet::Nerd => (glyphs.activity, format!("{} ", glyphs.detail)),
        GlyphSet::Unicode | GlyphSet::Ascii => ("{spinner}", String::new()),
    };
    let mut template = format!(
        "{} {{prefix}} {}",
        paint.paint(CYAN, lead),
        paint.paint(DIM, "· {time}")
    );
    if detailed {
        template += &format!("\n    {}", paint.paint(DIM, &format!("{cog}{{wide_msg}}")));
    }
    template
}

fn style(detailed: bool, paint: Paint, set: GlyphSet) -> ProgressStyle {
    let ticks = match set {
        GlyphSet::Ascii => ASCII_SPINNER,
        GlyphSet::Nerd | GlyphSet::Unicode => SPINNER,
    };
    ProgressStyle::with_template(&template(detailed, paint, set))
        .expect("the templates are fixed")
        .tick_strings(ticks)
        .with_key(
            "time",
            |state: &ProgressState, w: &mut dyn std::fmt::Write| {
                let seconds = state.elapsed().as_secs();
                let _ = write!(w, "{}:{:02}", seconds / 60, seconds % 60);
            },
        )
}

/// The step's name and how far it is: `Re-reading memories · 40/120 · 33%`.
pub fn header(label: &str, amount: Option<Amount>, paint: Paint) -> String {
    let mut header = paint.paint(BOLD, label);
    let Some(amount) = amount else {
        return header;
    };
    let Amount { done, total, bytes } = amount;
    let done = if total > 0 { done.min(total) } else { done };
    match (bytes, amount.percent()) {
        (false, Some(percent)) => {
            let _ = write!(header, " · {done}/{total} · {percent}%");
        }
        // A count of no known total says nothing a spinner doesn't.
        (false, None) => {}
        (true, percent) => {
            let (unit, size) = if done.max(total) >= 1_000_000 {
                ("MB", 1e6)
            } else {
                ("kB", 1e3)
            };
            let _ = write!(header, " · {:.1}", done as f64 / size);
            if let Some(percent) = percent {
                let _ = write!(header, "/{:.1} {unit} · {percent}%", total as f64 / size);
            } else {
                let _ = write!(header, " {unit}");
            }
        }
    }
    header
}

#[cfg(test)]
mod tests {
    use super::*;

    const COLOR: Paint = Paint {
        marks: true,
        color: true,
    };

    #[test]
    fn the_header_says_how_far_the_step_is() {
        let amount = |done, total, bytes| Some(Amount { done, total, bytes });
        assert_eq!(header("Drafting Nova", None, Paint::PLAIN), "Drafting Nova");
        // 40 of 120 is 33.3%: floored, as the status report is.
        assert_eq!(
            header("Re-reading memories", amount(40, 120, false), Paint::PLAIN),
            "Re-reading memories · 40/120 · 33%"
        );
        assert_eq!(
            header("Refreshing", amount(3, 0, false), Paint::PLAIN),
            "Refreshing"
        );
        // More than the whole is the whole.
        assert_eq!(
            header("Rebuilding", amount(9, 4, false), Paint::PLAIN),
            "Rebuilding · 4/4 · 100%"
        );
        assert_eq!(
            header(
                "Downloading model.onnx",
                amount(9_240_000, 23_000_000, true),
                Paint::PLAIN
            ),
            "Downloading model.onnx · 9.2/23.0 MB · 40%"
        );
        // The unit is the whole file's, not what has arrived of it.
        assert_eq!(
            header(
                "Downloading model.onnx",
                amount(512_000, 23_000_000, true),
                Paint::PLAIN
            ),
            "Downloading model.onnx · 0.5/23.0 MB · 2%"
        );
        assert_eq!(
            header(
                "Downloading config.json",
                amount(500, 2_000, true),
                Paint::PLAIN
            ),
            "Downloading config.json · 0.5/2.0 kB · 25%"
        );
        // A server that didn't say how long the file is.
        assert_eq!(
            header(
                "Downloading model.onnx",
                amount(9_240_000, 0, true),
                Paint::PLAIN
            ),
            "Downloading model.onnx · 9.2 MB"
        );
        assert_eq!(
            header("Rebuilding", amount(1, 2, false), COLOR),
            "\x1b[1mRebuilding\x1b[0m · 1/2 · 50%"
        );
    }

    #[test]
    fn the_row_is_marked_as_the_glyphs_allow() {
        assert_eq!(
            template(false, Paint::PLAIN, GlyphSet::Unicode),
            "{spinner} {prefix} · {time}"
        );
        assert_eq!(
            template(true, Paint::PLAIN, GlyphSet::Unicode),
            "{spinner} {prefix} · {time}\n    {wide_msg}"
        );
        assert_eq!(
            template(true, Paint::PLAIN, GlyphSet::Nerd),
            "\u{f051b} {prefix} · {time}\n    \u{f0493} {wide_msg}"
        );
        // ui-effect-cli writes ` · ` in every set, ASCII's too.
        assert_eq!(
            template(false, Paint::PLAIN, GlyphSet::Ascii),
            "{spinner} {prefix} · {time}"
        );
        assert_eq!(
            template(false, COLOR, GlyphSet::Unicode),
            "\x1b[36m{spinner}\x1b[0m {prefix} \x1b[2m· {time}\x1b[0m"
        );
    }
}
