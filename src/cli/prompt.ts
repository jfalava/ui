/**
 * Effect prompts for an invocation: drawn on stderr so stdout stays for reports, themed with the
 * current glyph set, with the live progress region paused and program status `blocked` while
 * they wait.
 */
import { Effect, Terminal } from "effect";
import { Prompt } from "effect/cli";
import type { Redacted } from "effect";

import { withProgressPaused } from "./output.ts";
import { withInput } from "./status.ts";
import type { BlockedKind } from "./status.ts";
import { Style } from "./style.ts";
import type { Ui } from "./style.ts";

/** Effect's prompt theme with the glyph set's symbols and the style's colour choice. */
export const promptTheme = (ui: Ui): Prompt.Theme =>
  Prompt.makeTheme({
    prefix: "?",
    pointer: ui.glyphs.pointer,
    pointerSmall: ui.glyphs.pointerSmall,
    ellipsis: ui.glyphs.ellipsis,
    tick: ui.glyphs.success,
    arrowUp: ui.glyphs.arrowUp,
    arrowDown: ui.glyphs.arrowDown,
    checkboxOn: ui.glyphs.checkboxOn,
    checkboxOff: ui.glyphs.checkboxOff,
    colors: ui.color,
  });

/** The terminal's input with output on `stream` and its size. */
const displayOn = (terminal: Terminal.Terminal, stream: NodeJS.WriteStream): Terminal.Terminal =>
  Terminal.make({
    ...terminal,
    columns: Effect.sync(() => stream.columns ?? 80),
    rows: Effect.sync(() => stream.rows ?? 24),
    display: (text) =>
      Effect.sync(() => {
        stream.write(text);
      }),
  });

export interface AskOptions {
  /** What the program waits for. Default: `question`. */
  readonly kind?: BlockedKind | undefined;
  /** The `blocked` label. Default: the prompt's message. */
  readonly label?: string | undefined;
  /** Where the prompt draws. Default: stderr. */
  readonly stream?: NodeJS.WriteStream | undefined;
}

/** The caller's options, with this prompt's kind and label where the caller set none. */
const askOptions = (options: AskOptions, kind: BlockedKind, label: string): AskOptions => ({
  kind: options.kind ?? kind,
  label: options.label ?? label,
  stream: options.stream,
});

/**
 * Runs `prompt` on stderr. A prompt quit fails with `Terminal.QuitError` and leaves the program
 * status cancelled, even when the caller catches it.
 */
export const ask = <A>(
  prompt: Prompt.Prompt<A>,
  options: AskOptions = {},
): Effect.Effect<A, Terminal.QuitError, Prompt.Environment> =>
  Effect.gen(function* () {
    const terminal = yield* Terminal.Terminal;
    const ui = yield* Style;

    return yield* Prompt.run(prompt).pipe(
      Effect.provideService(
        Terminal.Terminal,
        displayOn(terminal, options.stream ?? process.stderr),
      ),
      Effect.provideService(Prompt.Theme, promptTheme(ui)),
    );
  }).pipe(
    (effect) => withInput(effect, options.kind ?? "question", options.label ?? "Waiting for input"),
    withProgressPaused,
  );

/** Asks for approval; `initial` is the Enter answer, default no. */
export const confirm = (
  message: string,
  options: AskOptions & { readonly initial?: boolean | undefined } = {},
) =>
  ask(
    Prompt.Confirm({ message, initial: options.initial ?? false }),
    askOptions(options, "permission", message),
  );

export interface TextOptions extends AskOptions {
  /** The Enter answer. */
  readonly default?: string | undefined;
  /** Fails with the message to show, or succeeds with the value to return. */
  readonly validate?: ((value: string) => Effect.Effect<string, string>) | undefined;
}

/** Asks for one line of text. */
export const text = (message: string, options: TextOptions = {}) =>
  ask(
    // Effect spreads options over its defaults, so an explicit undefined would replace them.
    Prompt.String({
      message,
      default: options.default ?? "",
      validate: options.validate ?? Effect.succeed,
    }),
    askOptions(options, "question", message),
  );

/** Asks for a credential with masked input; the program reports it waits for `auth`. */
export const secret = (
  message: string,
  options: AskOptions = {},
): Effect.Effect<Redacted.Redacted, Terminal.QuitError, Prompt.Environment> =>
  ask(Prompt.Password({ message }), askOptions(options, "auth", message));

/** Asks for one of `choices`. */
export const select = <const A>(
  message: string,
  choices: ReadonlyArray<Prompt.SelectChoice<A>>,
  options: AskOptions = {},
) => ask(Prompt.Select({ message, choices }), askOptions(options, "question", message));
