# jfalava-ui-clap

Terminal UI shared by jfalava's Rust CLIs (clanka): what `@jfalava/ui-effect-cli` is to
effect/cli, this crate is to clap. It draws; clap parses. The glyph sets are ui-effect-cli's,
symbol for symbol, and a test in this repository keeps them that way.

| Module   | What it holds                                                                                             |
| -------- | --------------------------------------------------------------------------------------------------------- |
| `glyphs` | The `NERD`, `UNICODE` and `ASCII` sets, `GlyphSetting` (`auto`, `nerd`, `unicode`, `ascii`) and `detect`  |
| `paint`  | `Paint` per stream from TTY, `TERM=dumb` and `NO_COLOR`; the 16-colour ANSI styles                        |
| `style`  | `Ui`: `success`, `key`, `hash`, `muted`, `heading`, `info`, `note`, `warning`, `error`, `failed`, `hint`  |
| `status` | OSC 7501 rev 0.4 `Session` (and the OSC 2 window title), the `text` sanitizer, and this process's session |
| `row`    | The live indicatif row the session draws while a step is `working`                                        |
| `look`   | This process's look, `ui(paint)`, and `log`, `print` and `Above` to write above the live row              |
| `HELP`   | clap `Styles` in the same colours                                                                         |

## Use

```rust
use jfalava_ui_clap::{glyphs::GlyphSetting, look, status};

#[derive(clap::Parser)]
#[command(styles = jfalava_ui_clap::HELP)]
struct Cli {}

fn main() {
    look::start(GlyphSetting::Auto);
    let session = status::start("clanka", "CLANKA_PROGRAM_STATUS");
    status::phase("Re-reading memories");
    status::progress(40, 120);
    look::print(&look::ui(look::look().out).success("Re-read 120 memories"));
    session.close(status::Outcome::Done);
}
```

- Marks and colour go only to a stream that is a terminal and not `TERM=dumb`; `NO_COLOR` drops
  the colour and keeps the marks. `look::ui` draws a piped stream in ASCII, for the agents and
  logs that read it.
- `GlyphSetting::Auto` picks Nerd Font symbols in Ghostty, kitty, WezTerm and Rex, or where a
  Nerd Font is installed and the session is not over SSH, and plain Unicode elsewhere.
- Program status is on only when stderr is a terminal, `TERM` is not `dumb` and the opt-out
  variable is not `0`. Nothing is written until the first step.
- Close the session on every way out, to say how the run ended. `status::start` closes one the
  program forgot: as stopped when `main` returns or `std::process::exit` runs (not on Windows),
  and with its error when it panics, before the panic is printed. Either way the live row goes
  and the terminal gets its window title back. A signal that kills the process does neither, so
  handle an interrupt and close there.
- The `serde` feature derives `Deserialize` for `GlyphSetting`, in kebab case.

MIT licensed.
