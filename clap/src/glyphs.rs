//! The symbols every line and row is drawn with, in three sets: Nerd Font,
//! plain Unicode, and ASCII for output that agents read. The table is
//! `@jfalava/ui-effect-cli`'s `glyphSets`, field for field; a test in this
//! repository checks the two agree.

use std::path::{Path, PathBuf};

/// One set of symbols. Status glyphs are one terminal cell wide, so
/// continuation lines indent by four columns.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Glyphs {
    pub success: &'static str,
    pub failure: &'static str,
    pub info: &'static str,
    pub note: &'static str,
    pub warning: &'static str,
    pub error: &'static str,
    /// The phase a live row is in.
    pub activity: &'static str,
    /// The current item, one level below the phase.
    pub item: &'static str,
    /// The current subprocess, one level below the item.
    pub detail: &'static str,
    pub bullet: &'static str,
    pub bar_complete: &'static str,
    pub bar_incomplete: &'static str,
    pub ellipsis: &'static str,
    /// An empty value, such as a blank table cell.
    pub none: &'static str,
    /// Prompt choices and answers.
    pub pointer: &'static str,
    pub pointer_small: &'static str,
    pub checkbox_on: &'static str,
    pub checkbox_off: &'static str,
    pub arrow_up: &'static str,
    pub arrow_down: &'static str,
    /// Table borders use Unicode box drawing rather than `+`, `-` and `|`.
    pub box_drawing: bool,
}

/// From a Nerd Font's private-use range: boxes in a font without them.
pub const NERD: Glyphs = Glyphs {
    success: "✓",
    failure: "✗",
    info: "\u{f02fc}",
    note: "\u{f039e}",
    warning: "\u{f002a}",
    error: "\u{f015a}",
    activity: "\u{f051b}",
    item: "\u{f0317}",
    detail: "\u{f0493}",
    bullet: "•",
    bar_complete: "━",
    bar_incomplete: "─",
    ellipsis: "…",
    none: "—",
    pointer: "❯",
    pointer_small: "›",
    checkbox_on: "\u{f0132}",
    checkbox_off: "\u{f0131}",
    arrow_up: "↑",
    arrow_down: "↓",
    box_drawing: true,
};

/// In nearly every monospace font.
pub const UNICODE: Glyphs = Glyphs {
    success: "✓",
    failure: "✗",
    info: "ℹ",
    note: "›",
    warning: "⚠",
    error: "✗",
    activity: "◆",
    item: "↳",
    detail: "·",
    bullet: "•",
    bar_complete: "━",
    bar_incomplete: "─",
    ellipsis: "…",
    none: "—",
    pointer: "❯",
    pointer_small: "›",
    checkbox_on: "☒",
    checkbox_off: "☐",
    arrow_up: "↑",
    arrow_down: "↓",
    box_drawing: true,
};

/// For output that agents and logs read.
pub const ASCII: Glyphs = Glyphs {
    success: "+",
    failure: "x",
    info: "i",
    note: "-",
    warning: "!",
    error: "x",
    activity: "*",
    item: ">",
    detail: "-",
    bullet: "-",
    bar_complete: "#",
    bar_incomplete: "-",
    ellipsis: "...",
    none: "-",
    pointer: ">",
    pointer_small: ">",
    checkbox_on: "[x]",
    checkbox_off: "[ ]",
    arrow_up: "^",
    arrow_down: "v",
    box_drawing: false,
};

/// The set in use.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum GlyphSet {
    Nerd,
    Unicode,
    Ascii,
}

impl GlyphSet {
    pub const ALL: [Self; 3] = [Self::Nerd, Self::Unicode, Self::Ascii];

    /// `nerd`, `unicode` or `ascii`, as ui-effect-cli names them.
    pub fn name(self) -> &'static str {
        match self {
            Self::Nerd => "nerd",
            Self::Unicode => "unicode",
            Self::Ascii => "ascii",
        }
    }

    pub fn glyphs(self) -> &'static Glyphs {
        match self {
            Self::Nerd => &NERD,
            Self::Unicode => &UNICODE,
            Self::Ascii => &ASCII,
        }
    }
}

/// What a program's config asks for, such as clanka's `[ui] glyphs`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
#[cfg_attr(
    feature = "serde",
    derive(serde::Deserialize),
    serde(rename_all = "kebab-case")
)]
pub enum GlyphSetting {
    /// Nerd Font symbols where they will draw, plain Unicode elsewhere.
    #[default]
    Auto,
    Nerd,
    Unicode,
    Ascii,
}

/// Which set `setting` means here. No escape sequence asks a terminal for
/// its font, so `auto` goes by what can be told: a terminal that draws Nerd
/// Font symbols itself whatever font it is set to (Ghostty, kitty, WezTerm,
/// and Rex, which is assumed to as it is built on Ghostty's renderer), or a
/// Nerd Font installed on this machine. Over SSH the font is on the other
/// machine, so only the terminal counts there.
pub fn detect(
    setting: GlyphSetting,
    env: impl Fn(&str) -> Option<String>,
    font_dirs: &[PathBuf],
) -> GlyphSet {
    match setting {
        GlyphSetting::Nerd => return GlyphSet::Nerd,
        GlyphSetting::Unicode => return GlyphSet::Unicode,
        GlyphSetting::Ascii => return GlyphSet::Ascii,
        GlyphSetting::Auto => {}
    }
    let set = |name| env(name).is_some_and(|value| !value.is_empty());
    let term = env("TERM").unwrap_or_default();
    let program = env("TERM_PROGRAM").unwrap_or_default();
    let draws_them = matches!(term.as_str(), "xterm-ghostty" | "xterm-kitty" | "xterm-rex")
        || matches!(program.as_str(), "ghostty" | "WezTerm")
        || set("KITTY_WINDOW_ID")
        || set("REX_SESSION");
    if draws_them || (!set("SSH_CONNECTION") && font_dirs.iter().any(|dir| has_nerd_font(dir, 3))) {
        GlyphSet::Nerd
    } else {
        GlyphSet::Unicode
    }
}

/// Where fonts are installed on macOS and Linux, the system's and the user's.
pub fn font_dirs() -> Vec<PathBuf> {
    let mut dirs = vec![
        PathBuf::from("/Library/Fonts"),
        PathBuf::from("/usr/share/fonts"),
        PathBuf::from("/usr/local/share/fonts"),
    ];
    if let Some(home) = std::env::home_dir() {
        dirs.push(home.join("Library/Fonts"));
        dirs.push(home.join(".local/share/fonts"));
        // Where fontconfig looked before `.local/share`, and still does.
        dirs.push(home.join(".fonts"));
    }
    dirs
}

/// Whether a file named as a Nerd Font is in `dir`, at most `depth` deep.
/// The patched fonts and the symbols-only one all have `Nerd` in their names.
fn has_nerd_font(dir: &Path, depth: usize) -> bool {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return false;
    };
    let mut below = Vec::new();
    for entry in entries.flatten() {
        if entry.file_name().to_string_lossy().contains("Nerd") {
            return true;
        }
        if depth > 0 && entry.file_type().is_ok_and(|kind| kind.is_dir()) {
            below.push(entry.path());
        }
    }
    below.iter().any(|dir| has_nerd_font(dir, depth - 1))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// An environment of the given variables and nothing else.
    fn env(vars: &'static [(&'static str, &'static str)]) -> impl Fn(&str) -> Option<String> {
        move |name| {
            vars.iter()
                .find(|(key, _)| *key == name)
                .map(|(_, value)| (*value).to_owned())
        }
    }

    #[test]
    fn the_setting_decides_when_it_names_a_set() {
        let fonts = tempfile::tempdir().unwrap();
        std::fs::write(fonts.path().join("BlexMonoNerdFont-Regular.ttf"), "").unwrap();
        let dirs = [fonts.path().to_owned()];
        let ghostty = env(&[("TERM", "xterm-ghostty")]);
        assert_eq!(
            detect(GlyphSetting::Unicode, &ghostty, &dirs),
            GlyphSet::Unicode
        );
        assert_eq!(
            detect(GlyphSetting::Ascii, &ghostty, &dirs),
            GlyphSet::Ascii
        );
        assert_eq!(detect(GlyphSetting::Nerd, env(&[]), &[]), GlyphSet::Nerd);
        assert_eq!(detect(GlyphSetting::Auto, env(&[]), &[]), GlyphSet::Unicode);
    }

    #[test]
    fn a_terminal_that_draws_the_symbols_itself_gets_them_anywhere() {
        // Over SSH and with no font here: the terminal has its own.
        for vars in [
            &[
                ("TERM", "xterm-ghostty"),
                ("SSH_CONNECTION", "10.0.0.1 1 10.0.0.2 22"),
            ][..],
            &[("TERM", "xterm-kitty")],
            &[("TERM", "xterm-256color"), ("KITTY_WINDOW_ID", "3")],
            &[("TERM", "xterm-256color"), ("TERM_PROGRAM", "WezTerm")],
            &[("TERM", "xterm-256color"), ("TERM_PROGRAM", "ghostty")],
            &[("TERM", "xterm-rex")],
            &[("TERM", "xterm-256color"), ("REX_SESSION", "s-1")],
        ] {
            let vars: &'static [(&str, &str)] = vars;
            assert_eq!(
                detect(GlyphSetting::Auto, env(vars), &[]),
                GlyphSet::Nerd,
                "{vars:?}"
            );
        }
        for vars in [
            &[
                ("TERM", "xterm-256color"),
                ("TERM_PROGRAM", "Apple_Terminal"),
            ][..],
            &[("TERM", "alacritty")],
            &[("TERM", "xterm-256color"), ("REX_SESSION", "")],
        ] {
            let vars: &'static [(&str, &str)] = vars;
            assert_eq!(
                detect(GlyphSetting::Auto, env(vars), &[]),
                GlyphSet::Unicode,
                "{vars:?}"
            );
        }
    }

    #[test]
    fn a_nerd_font_installed_here_counts_unless_the_terminal_is_elsewhere() {
        let fonts = tempfile::tempdir().unwrap();
        let dirs = [fonts.path().join("missing"), fonts.path().to_owned()];
        let local = env(&[("TERM", "xterm-256color")]);
        let remote = env(&[
            ("TERM", "xterm-256color"),
            ("SSH_CONNECTION", "10.0.0.1 1 10.0.0.2 22"),
        ]);
        // `monerd` is a font's name, not a Nerd Font.
        std::fs::write(fonts.path().join("monerd_outlinebold.otf"), "").unwrap();
        assert_eq!(detect(GlyphSetting::Auto, &local, &dirs), GlyphSet::Unicode);
        // As a package installs one: a directory or two down.
        let nested = fonts.path().join("truetype/blex");
        std::fs::create_dir_all(&nested).unwrap();
        std::fs::write(nested.join("BlexMonoNerdFont-Regular.ttf"), "").unwrap();
        assert_eq!(detect(GlyphSetting::Auto, &local, &dirs), GlyphSet::Nerd);
        // Over SSH the font that draws is on the machine with the screen.
        assert_eq!(
            detect(GlyphSetting::Auto, &remote, &dirs),
            GlyphSet::Unicode
        );
    }
}
