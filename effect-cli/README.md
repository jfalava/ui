# @jfalava/ui-effect-cli

Terminal UI shared by jfalava's Effect CLIs (manifold, outfitting-manager, machine-memory): the
style vocabulary and glyph sets, terminal text sanitizing, OSC 7501 program status, a live
progress region and a listr2 renderer.

ESM only, compiled JS with `.d.ts`, `"sideEffects": false`, and one subpath per feature. Nothing
runs at import. `effect` is a peer dependency; `listr2` is an optional peer dependency that only
`/listr` imports.

## Subpaths

| Subpath                            | What it holds                                                                                                                                                                                 | Third-party imports                      |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `@jfalava/ui-effect-cli/style`     | `makeUi` (`success`, `key`, `hash`, `muted`, `heading`, `info`, `note`, `warning`, `error`, `failed`, `hint`), glyph sets `nerd`, `unicode`, `ascii`, the `Style` reference, `glyphSetConfig` | picocolors                               |
| `@jfalava/ui-effect-cli/sanitize`  | `terminalText` (one line, UTF-8 byte limit), `retainedOutput` (keeps SGR and OSC 8 only), `utf8Length`                                                                                        | none                                     |
| `@jfalava/ui-effect-cli/output`    | `TerminalOutput` and the `Output` reference, `writeOutput`, `withProgressPaused`                                                                                                              | none                                     |
| `@jfalava/ui-effect-cli/status`    | OSC 7501 rev 0.4 encoder and schema, `createStatusSession`, `withProgramStatus`, `withInput`, the `ProgramStatus` reference, `ringBell`                                                       | none                                     |
| `@jfalava/ui-effect-cli/hyperlink` | `hyperlink` (OSC 8), `hyperlinksEnabled`, `chunkText`                                                                                                                                         | none                                     |
| `@jfalava/ui-effect-cli/progress`  | `LiveProgress`, `createProgress`, `withProgress`, `withActivity`, `barLine`, `fmtDuration`                                                                                                    | cli-progress, cli-truncate, string-width |
| `@jfalava/ui-effect-cli/prompt`    | `ask`, `confirm`, `text`, `secret`, `select`, `multiSelect`, `PromptIO`, `promptTheme`: Effect prompts on stderr, themed with the glyph set                                                   | none beyond `effect/cli`                 |
| `@jfalava/ui-effect-cli/table`     | `renderTable`, `renderKeyValues`, `compact`, `truncate`, `titleCase`, `wrapText`                                                                                                              | table, string-width                      |
| `@jfalava/ui-effect-cli/help`      | `commandHelpLayer`, `makeCommandHelpFormatter`: Effect CLI help with a related-commands section on leaf commands                                                                              | none beyond `effect/cli`                 |
| `@jfalava/ui-effect-cli/listr`     | `ProgressRenderer`, `createRun`, `runTasks`, `makePhaseReporter`                                                                                                                              | listr2 (optional peer), and `/progress`  |

## Program status

One foreground invocation owns the root record. The app id, title prefix and opt-out variable are
configuration:

```ts
import { withProgramStatus, ProgramStatus } from "@jfalava/ui-effect-cli/status";

const main = command.pipe(
  withProgramStatus({
    app: "manifold",
    titlePrefix: "manifold",
    disableEnv: "MANIFOLD_PROGRAM_STATUS",
  }),
);
```

- Reports and the OSC 2 window title go to stderr with synchronous writes, so the final report
  lands before exit. `stdoutOutput()` is there for a command whose output is the report itself.
- Reporting is on only when the output is a TTY, `TERM` is not `dumb` and the opt-out variable is
  not `0`. `TERM` and the opt-out are read through the current `ConfigProvider`.
- `msg` says what the record is doing (`<command>: <phase>` when `begin(command)` named one). The
  final report carries the `summary` instead, when there is one.
- `alert("error")` reports `error` and keeps it until close. When reporting is off, alerts ring
  one bell for a password and two for an error.
- The final report is `idle` on interruption or a prompt quit, `error` on failure, a non-zero
  `process.exitCode` or a summary with errors, and `done` otherwise. It keeps its record and then
  resets the window title, since terminals such as Rex name the tab after it.
- `idle(label)` reports a program at rest, waiting for the user's next instruction, such as a
  full-screen view between commands. Work ends the rest, and `resume` after `blocked` returns to
  it. Closing at rest reports `clear` instead of `done`: the user has seen everything, and `done`
  would call them back.

- A progress region is the phase while it runs. Its current operation (the item, else the
  detail or `track` label) is the session's `step`: the window title names it, `msg` reads
  `<command>: <region> · <operation>`, and the percentage carries across operations. Each
  change is one report (`StatusSession.report`). The
  earlier phase comes back when the region ends.

## Glyphs

`nerd` needs a Nerd Font. `unicode` uses common Unicode symbols. `ascii` is for output that agents
read. Pick one at runtime and provide it as `Style`:

```ts
const glyphs = yield * glyphSetConfig("MACHINE_MEMORY_GLYPHS").pipe(Config.withDefault("ascii"));
program.pipe(Effect.provideService(Style, makeUi({ glyphs })));
```

## Progress and listr2

`TerminalOutput` owns one terminal's live region; retained writes through it clear the region
first. Effect code reads it from the `Output` reference, so `withProgress`, `withActivity`,
`writeOutput` and `runTasks` share it. Promise code that calls `createRun` or `createProgress`
directly should pass the same `output` (and `ui`, `status`) to every call; without one each call
gets its own.

- A region started inside another, such as a `withActivity` inside a `withProgress`, takes the
  terminal from its first row until it finishes, then the outer one draws again. A region that
  never draws, such as a count of zero operations, leaves the outer one on screen.
- `withProgressPaused` (and `output.pause()` with `output.resume()`) hides the region for a
  renderer that takes the terminal. Pauses count, and `writeOutput` during one redraws nothing.
- Interrupting `runTasks` ends its display and status reports at once and starts no later task.
  The task in flight finishes on its own, subtasks included; listr2's `cancel` is not used,
  because it exits the process.

## Prompts

`confirm`, `text`, `secret` and `select` draw on stderr, so stdout stays for reports. While one
waits, the live progress region is paused and program status is `blocked` (`permission` for
`confirm`, `auth` for `secret`, `question` otherwise). A quit fails with `Terminal.QuitError` and
leaves the session cancelled even when the caller catches it. Without a TTY on stdin they fail
with `PromptUnavailableError` before drawing anything, so callers can fall back to a flag.
The `PromptIO` reference sets where prompts read and draw for a whole invocation; tests provide
`{ input: { isTTY: true } }` to drive prompts deep in a call chain through a test `Terminal`. They need `Prompt.Environment`,
which `BunServices.layer` provides.

Formerly `@jfalava/ui` (0.1.5 and earlier), whose subpaths were `@jfalava/ui/cli/<name>`.
`bun run build:npm` writes `dist/`. Bumping `version` in `package.json` on `main` releases it:
`release.yml` runs `check` and publishes to npm with trusted publishing.
