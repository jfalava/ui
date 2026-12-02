/**
 * Effect prompts for an invocation: drawn on stderr so stdout stays for reports, themed with the
 * current glyph set, with the live progress region paused and program status `blocked` while
 * they wait.
 */
import { Context, Data, Effect, Terminal } from "effect";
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

/**
 * Where prompts read and draw. `input` decides whether a prompt may run; `stream`, when set,
 * replaces the `Terminal`'s own display and size. Provide one in tests to drive prompts through
 * a test `Terminal` layer: `{ input: { isTTY: true } }` draws with that layer's `display`.
 */
export interface PromptIO {
  readonly input: { readonly isTTY?: boolean | undefined };
  readonly stream?: NodeJS.WriteStream | undefined;
}

/** Default: stdin decides, and prompts draw on stderr. */
export const PromptIO = Context.Reference<PromptIO>("@jfalava/ui-effect-cli/prompt/PromptIO", {
  defaultValue: () => ({ input: process.stdin, stream: process.stderr }),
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
  /** Where the prompt draws. Default: `PromptIO`'s stream. */
  readonly stream?: NodeJS.WriteStream | undefined;
  /** Where answers come from; the prompt runs only when it is a TTY. Default: `PromptIO`'s input. */
  readonly input?: { readonly isTTY?: boolean | undefined } | undefined;
}

/**
 * The prompt could not run because its input is not a terminal, such as piped stdin or CI.
 * Nothing was drawn and program status is unchanged; callers fall back or ask for a flag.
 */
export class PromptUnavailableError extends Data.TaggedError("PromptUnavailableError")<{
  readonly message: string;
}> {}

/** The caller's options, with this prompt's kind and label where the caller set none. */
const askOptions = (options: AskOptions, kind: BlockedKind, label: string): AskOptions => ({
  kind: options.kind ?? kind,
  label: options.label ?? label,
  stream: options.stream,
  input: options.input,
});

/**
 * Runs `prompt` on stderr. Without a TTY on the input it fails with `PromptUnavailableError`
 * before drawing anything. A prompt quit fails with `Terminal.QuitError` and leaves the program
 * status cancelled, even when the caller catches it.
 */
export const ask = <A>(
  prompt: Prompt.Prompt<A>,
  options: AskOptions = {},
): Effect.Effect<A, Terminal.QuitError | PromptUnavailableError, Prompt.Environment> =>
  Effect.gen(function* () {
    const io = yield* PromptIO;

    if ((options.input ?? io.input).isTTY !== true) {
      return yield* new PromptUnavailableError({
        message: `${options.label ?? "This prompt"} needs an interactive terminal.`,
      });
    }

    return yield* run(prompt, options.stream ?? io.stream, options);
  });

const run = <A>(
  prompt: Prompt.Prompt<A>,
  stream: NodeJS.WriteStream | undefined,
  options: AskOptions,
) =>
  Effect.gen(function* () {
    const terminal = yield* Terminal.Terminal;
    const ui = yield* Style;

    return yield* Prompt.run(prompt).pipe(
      Effect.provideService(
        Terminal.Terminal,
        stream === undefined ? terminal : displayOn(terminal, stream),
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
  /** Pre-filled, editable answer: Enter accepts it as is, and typing edits it. */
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
): Effect.Effect<
  Redacted.Redacted,
  Terminal.QuitError | PromptUnavailableError,
  Prompt.Environment
> => ask(Prompt.Password({ message }), askOptions(options, "auth", message));

/** Asks for one of `choices`. */
export const select = <const A>(
  message: string,
  choices: ReadonlyArray<Prompt.SelectChoice<A>>,
  options: AskOptions = {},
) => ask(Prompt.Select({ message, choices }), askOptions(options, "question", message));

export interface MultiSelectOptions extends AskOptions {
  /** Fewest choices Enter accepts. */
  readonly min?: number | undefined;
  /** Most choices Enter accepts. */
  readonly max?: number | undefined;
}

type MultiSelectBounds = { min?: number; max?: number };

/** Asks for any number of `choices`, between `min` and `max` when set. */
export const multiSelect = <const A>(
  message: string,
  choices: ReadonlyArray<Prompt.SelectChoice<A>>,
  options: MultiSelectOptions = {},
) => {
  // Effect's options take no explicit undefined, so add only the bounds that are set.
  const bounds: MultiSelectBounds = {};

  if (options.min !== undefined) {
    bounds.min = options.min;
  }

  if (options.max !== undefined) {
    bounds.max = options.max;
  }

  return ask(
    Prompt.MultiSelect({ message, choices, ...bounds }),
    askOptions(options, "question", message),
  );
};
