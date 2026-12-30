# jfa_cli

Terminal UI for command line programs in [Blood](https://github.com/anomalyco/blood): what
[`jfalava-ui-clap`](../clap/) is to clap. It draws; Blood's `cli` parses. The glyph sets and status
lines are `@jfalava/ui-effect-cli`'s, and a test in this repository keeps them that way.

| File           | What it has                                                                                |
| -------------- | ------------------------------------------------------------------------------------------ |
| `term.blood`   | `Term`: lines on stdout and stderr, the step a run is on, and how it ended                 |
| `row.blood`    | `Term.watch`, which draws the live row while work goes on, and `Cleanup`                   |
| `status.blood` | OSC 7501 rev 0.4 records and the window title: `State`, `Outcome`, `Amount`, `plain`       |
| `style.blood`  | `Ui`: `success`, `key`, `hash`, `muted`, `heading`, `info`, `note`, `warning`, `error`, `failed`, `hint` |
| `glyphs.blood` | The Nerd Font, Unicode and ASCII sets, and `GlyphSetting` (`auto`, `nerd`, `unicode`, `ascii`) |
| `paint.blood`  | `Paint` per stream from the terminal, `TERM=dumb` and `NO_COLOR`; the 16 ANSI colors        |
| `help.blood`   | `Paint.help`, which colors the help `cli` writes                                           |

## Use it

Take it from git at a commit, with Blood 0.0.27. The program needs `ffi: Ffi {}` too, for `Cleanup`:

```text
Package {
    name: "demo"
    toolchain: "0.0.27"
    entry: "demo.main"
    deps: [Dep { name: "jfa_cli", source: .Git { url: "https://github.com/jfalava/ui", rev: "<sha>", path: "blood-cli" }, caps: [.Clock, .Env, .Fs, .Stdio, .Tty, .Scheduler], allow_ffi: true }]
    ffi: Ffi {}
}
```

```text
namespace demo

struct Refused { why: str }

fn read_all(mut t: jfa_cli.Term) -> u64 needs { jfa_cli.Machine, jfa_cli.Cleanup, std.tasks.Tasks } fails { Refused } {
    t.watch { live =>
        live.with { mut t => t.phase("Reading memories") }
        for i in 0..40 {
            let words = std.sys.Fs.read_text("memories/$i.md") ?? fail Refused { why: "cannot read memory $i" }
            live.with { mut t =>
                if words.is_empty() { t.warning("Memory $i is empty") }
                t.progress(i + 1, 40)
            }
        }
        40
    }
}

pub fn main() -> u8 needs { jfa_cli.Machine, jfa_cli.Cleanup } {
    let t = jfa_cli.Term.open("demo", "DEMO_PROGRAM_STATUS", .Auto)
    try {
        let n = provide { std.tasks.PoolTasks } { read_all(mut t)? }
        t.success("Read $n memories")
        t.summary("$n memories read")
        t.close(.Done)
        0
    } catch {
        Refused { why } => {
            t.failed("reading failed")
            t.error(why)
            t.close(.Error(why))
            1
        }
    }
}
```

In a terminal the row is `⠹ Reading memories · 12/40 · 30% · 0:03`, and `detail`, `count` with
`tick`, and `retrying` put a line under it. Rex shows the same on the tab. Piped, there is no row, no
report and no color, for the agents and logs that read it: warnings and errors start with `warning: `
and `Error: `, and other lines are marked in ASCII.

`watch` lends the `Term` behind a lock, since another thread draws the row. Keep the lock for a line
or a report. A failure in the body leaves the function around it, as from any block, so the call takes
no `?`, and `try` can't wrap it: put `watch` in a function that fails, as above.

Steps work without `watch` as well: they are reported, with no row.

## How a run ends

Call `close` on every way out of a program that named a step. It gives the window title back.

A program that traps, or is stopped by SIGINT, SIGTERM, SIGHUP or SIGQUIT, does it by itself from
the first `watch` on, and keeps its exit status. A program that can't have `ffi` provides
`jfa_cli.Cleanup.None` and goes without. One that handles a signal itself closes there.

## What it does not do

- `main` returning without `close` leaves the window title behind: Blood has no hook for that.
- The row is cut to the width the window had when the program began.
- There are no prompts to choose from and no tables; `prompt` only writes the question.

## Develop

From this folder, with the compiler `package.blood` names: `blood check --all-errors`, `blood lint`
and `blood test`. `parity_tests.blood` reads `../effect-cli/`.
