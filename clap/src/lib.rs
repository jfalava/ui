#![doc = include_str!("../README.md")]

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
