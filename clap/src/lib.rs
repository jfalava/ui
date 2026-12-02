//! The terminal UI shared by jfalava's Rust CLIs: what
//! [`@jfalava/ui-effect-cli`](https://www.npmjs.com/package/@jfalava/ui-effect-cli)
//! is to effect/cli, this is to clap. It draws; clap parses.
//!
//! - [`glyphs`]: the Nerd Font, Unicode and ASCII glyph sets, and which one a
//!   terminal can draw.
//! - [`paint`]: marks and colours per stream, from `TERM` and `NO_COLOR`.
//! - [`style`]: status lines, keys, hashes, headings and hints.
//! - [`status`]: program status over OSC 7501, and the window title.
//! - [`row`]: the live row the status session draws while a step works.
//! - [`look`]: this process's look, and writing above the live row.
//! - [`HELP`]: clap help in the same colours.

pub mod glyphs;
pub mod look;
pub mod paint;
pub mod row;
pub mod status;
pub mod style;

use clap::builder::styling::Styles;

/// Help in the colours the rest of the output uses. clap leaves them out when
/// the help is piped or `NO_COLOR` is set.
pub const HELP: Styles = Styles::styled()
    .header(paint::BOLD)
    .usage(paint::BOLD)
    .literal(paint::CYAN)
    .error(paint::RED);
