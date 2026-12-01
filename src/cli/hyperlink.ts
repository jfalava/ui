/**
 * OSC 8 hyperlinks, in the BEL-terminated form `retainedOutput` keeps, and URL chunks that stay
 * copyable in a narrow terminal.
 */
import { Config, Effect, Option } from "effect";

/** Whether a stream may carry hyperlinks; anything with `isTTY`, such as `process.stdout`. */
export interface HyperlinkTarget {
  readonly isTTY?: boolean | undefined;
}

// oxlint-disable-next-line no-control-regex -- A URI with a control character could end the OSC early.
const UNSAFE_HREF = /[\u0000-\u001f\u007f-\u009f]/;

/**
 * `label` linked to `href`. Returns `label` alone when `enabled` is false, `href` is empty, or
 * `href` holds a control character that could end the sequence and inject another.
 */
export const hyperlink = (href: string, label: string, enabled = true): string =>
  !enabled || href.length === 0 || UNSAFE_HREF.test(href)
    ? label
    : `\u001b]8;;${href}\u0007${label}\u001b]8;;\u0007`;

const envValue = (name: string) =>
  Config.String(name).pipe(
    Config.withDefault(""),
    Effect.orElseSucceed(() => ""),
  );

/**
 * True when `target` is a TTY, `TERM` is not `dumb` and `NO_COLOR` is unset or empty, read
 * through the current ConfigProvider. Default target: stdout, where reports go.
 */
export const hyperlinksEnabled = (target: HyperlinkTarget = process.stdout) =>
  Effect.gen(function* () {
    if (target.isTTY !== true) {
      return false;
    }

    const term = yield* envValue("TERM");
    const noColor = yield* Config.String("NO_COLOR").pipe(
      Config.option,
      Effect.orElseSucceed(() => Option.none<string>()),
    );

    return term !== "dumb" && Option.isNone(noColor);
  });

/** Splits `text` into chunks of at most `width` characters (minimum 8). An empty text is one empty chunk. */
export const chunkText = (text: string, width: number): string[] => {
  const max = Math.max(8, width);

  if (text.length === 0) {
    return [""];
  }

  const chunks: string[] = [];

  for (let index = 0; index < text.length; index += max) {
    chunks.push(text.slice(index, index + max));
  }

  return chunks;
};
