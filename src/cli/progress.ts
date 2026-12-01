/**
 * @effect-diagnostics nodeBuiltinImport:off — ANSI-aware width math for the live region.
 *
 * A live progress region on stderr that replaces its rows in place, and retained output that
 * clears the region before it is written so the two never interleave.
 */
import { stripVTControlCharacters } from "node:util";

import cliProgress from "cli-progress";
import cliTruncate from "cli-truncate";
import { Context, Effect } from "effect";
import stringWidth from "string-width";

import { retainedOutput, terminalText } from "./sanitize.ts";
import { ProgramStatus } from "./status.ts";
import type { StatusSession } from "./status.ts";
// oxlint-disable-next-line anti-slop-effect/no-service-constructor-imports -- Promise callers pass no Style; makeUi() is the same default Style provides.
import { makeUi, Style } from "./style.ts";
import type { Ui } from "./style.ts";

/**
 * One terminal: the live region that currently owns it, and retained writes around that
 * region. Use one per invocation; `Output` provides it to Effect code.
 */
export class TerminalOutput {
  #active: LiveProgress | undefined;

  get active(): LiveProgress | undefined {
    return this.#active;
  }

  /** A new region replaces the previous owner. */
  claim(live: LiveProgress): void {
    if (this.#active !== live) {
      this.#active?.finish();
      this.#active = live;
    }
  }

  release(live: LiveProgress): void {
    if (this.#active === live) {
      this.#active = undefined;
    }
  }

  /** Clears the live region, writes sanitized retained text, then redraws the region. */
  write(message: string, stream: NodeJS.WriteStream = process.stdout): void {
    const current = this.#active;
    current?.pause();
    stream.write(retainedOutput(message));
    current?.resume();
  }

  /** Invocation finalizer: stops the live region and restores the cursor. */
  finish(): void {
    this.#active?.finish();
  }
}

/** The invocation's terminal output. The default is process-wide, as the terminal is. */
export const Output = Context.Reference<TerminalOutput>("@jfalava/ui/cli/progress/Output", {
  defaultValue: () => new TerminalOutput(),
});

export interface ProgressOptions {
  /** Where the live region draws. Default: stderr. */
  readonly stream?: NodeJS.WriteStream | undefined;
  /** Print the title once when the stream is not a TTY. Default: true. */
  readonly announceNonTTY?: boolean | undefined;
  readonly ui?: Ui | undefined;
  readonly output?: TerminalOutput | undefined;
  /** Receives the phase and percentage. */
  readonly status?: StatusSession | undefined;
}

/** One cli-progress owner for all live rows, never one renderer per callback. */
export class LiveProgress {
  private container: cliProgress.MultiBar | undefined;
  private bars: ReturnType<cliProgress.MultiBar["create"]>[] = [];
  private lines: string[] = [];
  private finished = false;
  private suspended = false;
  private renderedLines: string[] = [];
  private renderedColumns = 80;
  private readonly startedAt = Date.now();
  private readonly graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  private readonly output: TerminalOutput;
  readonly stream: NodeJS.WriteStream;
  readonly isTTY: boolean;

  constructor(options: ProgressOptions = {}) {
    this.stream = options.stream ?? process.stderr;
    this.isTTY = this.stream.isTTY === true && process.env.TERM !== "dumb";
    this.output = options.output ?? new TerminalOutput();
    this.output.claim(this);

    if (this.isTTY) {
      this.stream.on("resize", this.resize);
    }
  }

  private readonly resize = (): void => {
    if (!this.container) {
      return;
    }

    this.pause();
    this.resume();
  };

  update(lines: readonly string[]): void {
    if (this.finished) {
      return;
    }

    // Each logical status occupies one terminal row.
    this.lines = lines.map((line) => line.replaceAll(/\r?\n/g, " "));

    if (!this.isTTY || this.suspended) {
      return;
    }

    if (this.lines.length === 0) {
      this.pause();
      this.suspended = false;

      return;
    }

    // Park on an empty row so terminals agree about whether the cursor row reflows.
    const visible = [...this.lines.slice(0, Math.max(1, (this.stream.rows ?? 24) - 3)), ""];

    if (this.bars.length !== visible.length) {
      this.pause();
    }

    this.suspended = false;

    if (this.container === undefined) {
      this.draw(visible);
    } else {
      // pause() resets bars whenever the row count changes, so every visible line has a bar.
      visible.forEach((line, index) => this.bars[index]?.update(0, { line }));
    }
  }

  private draw(visible: readonly string[]): void {
    const container = new cliProgress.MultiBar({
      stream: this.stream,
      format: "{line}",
      fps: 5,
      forceRedraw: true,
      hideCursor: true,
      // cli-progress's linewrap=true slices raw ANSI bytes, not terminal cells.
      linewrap: false,
      clearOnComplete: true,
      stopOnComplete: false,
      gracefulExit: false,
    });

    this.container = container;

    const pendingLines: string[] = [];
    container.on("redraw-post", () => {
      this.renderedLines = [...pendingLines];
      this.renderedColumns = Math.max(1, this.stream.columns ?? 80);
    });
    container.on("stop-pre-clear", () => {
      const columns = Math.max(1, this.stream.columns ?? 80);

      if (columns >= this.renderedColumns) {
        return;
      }

      // Correct reflow displacement of content rows, excluding the empty cursor row.
      // Never erase retained reports above the live region.
      let extraRows = 0;

      for (const line of this.renderedLines.slice(0, -1)) {
        let cells = 0;

        for (const { segment } of this.graphemes.segment(stripVTControlCharacters(line))) {
          const width = Math.min(columns, stringWidth(segment));

          if (cells + width > columns) {
            extraRows++;
            cells = 0;
          }

          cells += width;
        }
      }

      if (extraRows > 0) {
        this.stream.write(`\u001b[${extraRows}A`);
      }
    });
    this.bars = visible.map((line, index) =>
      container.create(
        1,
        0,
        { line },
        {
          format: (options, params, payload) => {
            const columns = Math.max(1, this.stream.columns ?? 80);

            const formatted = cliTruncate(
              cliProgress.Format.Formatter(
                { ...options, format: index === 0 ? "{line} · {duration_formatted}" : "{line}" },
                { ...params, startTime: this.startedAt },
                payload,
              ),
              Math.max(1, columns - 1),
            );

            pendingLines[index] = formatted;

            return formatted;
          },
        },
      ),
    );
    container.update();
  }

  pause(): void {
    this.suspended = true;
    this.container?.stop();
    this.container = undefined;
    this.bars = [];
    this.renderedLines = [];
  }

  resume(): void {
    this.suspended = false;

    if (!this.finished) {
      this.update(this.lines);
    }
  }

  finish(): void {
    if (this.finished) {
      return;
    }

    this.finished = true;
    this.pause();
    this.stream.off("resize", this.resize);
    this.output.release(this);
  }
}

/** Retained text through the invocation's output, which clears the live region first. */
export const writeOutput = (message: string, stream?: NodeJS.WriteStream) =>
  Effect.flatMap(Output, (output) => Effect.sync(() => output.write(message, stream)));

/** Pauses the live region while another renderer, such as a prompt, owns the terminal. */
export const withProgressPaused = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.flatMap(Output, (output) =>
    Effect.suspend(() => {
      const current = output.active;
      current?.pause();

      return effect.pipe(Effect.ensuring(Effect.sync(() => current?.resume())));
    }),
  );

export const fmtDuration = (ms: number): string => {
  const s = Math.round(ms / 1000);

  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m${String(s % 60).padStart(2, "0")}s`;
};

export interface BarUpdate {
  readonly done: number;
  readonly total: number;
  readonly counts?: readonly (readonly [string, number])[] | undefined;
  readonly startedAt: number;
  /** Default: `Date.now()`. */
  readonly now?: number | undefined;
}

/** `[━━──────] 34/104 · 32% matched=3 · elapsed=4s · eta=8s`, six cells wide. */
export const barLine = (
  { done, total, counts = [], startedAt, now = Date.now() }: BarUpdate,
  ui: Ui = makeUi(),
): string => {
  const { barComplete, barIncomplete } = ui.glyphs;
  const progress = total > 0 ? Math.min(1, done / total) : 1;
  const remaining = Math.max(total - done, 0);
  const etaSec = done > 0 ? (((now - startedAt) / done) * remaining) / 1000 : 0;

  return cliProgress.Format.Formatter(
    {
      barsize: 6,
      barCompleteChar: barComplete,
      barIncompleteChar: barIncomplete,
      formatBar: (ratio: number) => {
        const complete = Math.min(6, Math.max(0, Math.floor(ratio * 6)));

        return (
          ui.colors.cyan(barComplete.repeat(complete)) +
          ui.colors.dim(barIncomplete.repeat(6 - complete))
        );
      },
      formatTime: (seconds: number) => fmtDuration(seconds * 1000),
      format: "[{bar}] {value}/{total} · {percentage}%{suffix}",
    },
    {
      progress,
      value: done,
      total,
      eta: etaSec,
      startTime: startedAt,
      stopTime: null,
      maxWidth: process.stderr.columns ?? 120,
    },
    {
      suffix: `${counts.map(([label, value]) => ` ${label}=${value}`).join("")} · elapsed=${fmtDuration(now - startedAt)}${done < total && etaSec > 0 ? ` · eta=${fmtDuration(etaSec * 1000)}` : ""}`,
    },
  );
};

export interface Progress {
  /** Sets the count and the current detail. */
  update(done: number, total: number, label?: string): void;
  /** The current item, one level below the title. Clears the detail. */
  item(label: string): void;
  /** The current subprocess, one level below the item. */
  detail(label: string): void;
  /** Retained output on the progress stream. */
  log(message: string): void;
  /** Runs `effect` with `label` as the detail and counts it as one operation when it ends. */
  track<A, E, R>(label: string, effect: Effect.Effect<A, E, R>): Effect.Effect<A, E, R>;
  finish(): void;
}

/**
 * A titled region: `title · done/total · %`, then the item and detail rows. The title is the
 * program-status phase; a total of zero draws nothing.
 */
export const createProgress = (
  title: string,
  total?: number,
  options: ProgressOptions = {},
): Progress => {
  const ui = options.ui ?? makeUi();
  const output = options.output ?? new TerminalOutput();
  const live = new LiveProgress({ ...options, output });
  const { colors, glyphs } = ui;
  let operationCount = total;
  let attempted = 0;
  let announced = false;
  let finished = false;
  let item = "";

  const update = (label: string) => {
    if (finished || operationCount === 0) {
      return;
    }

    options.status?.phase(title);

    if (operationCount !== undefined) {
      options.status?.progress(attempted, operationCount);
    }

    if (!live.isTTY && !announced && options.announceNonTTY !== false) {
      live.stream.write(
        `${glyphs.activity} ${terminalText(title, 4096)}${operationCount === undefined ? "" : ` (${operationCount} operations)`}\n`,
      );
      announced = true;
    }

    const count =
      operationCount === undefined
        ? ""
        : ` · ${attempted}/${operationCount} · ${Math.floor((attempted * 100) / operationCount)}%`;

    live.update([
      `${colors.cyan(glyphs.activity)} ${colors.bold(terminalText(title, 4096))}${count}`,
      ...(item ? [`    ${colors.blue(glyphs.item)} ${colors.dim(terminalText(item, 4096))}`] : []),
      ...(label
        ? [
            `${item ? "        " : "    "}${colors.dim(`${glyphs.detail} ${terminalText(label, 4096)}`)}`,
          ]
        : []),
    ]);
  };

  return {
    update: (done, count, label = title) => {
      attempted = done;
      operationCount = count;
      update(label);
    },
    item: (label) => {
      item = label;
      update("");
    },
    detail: (label) => update(label),
    log: (message) => output.write(`${message.replaceAll(/\n+$/g, "")}\n`, live.stream),
    track: (label, effect) =>
      Effect.suspend(() => {
        update(label);

        return effect.pipe(
          Effect.ensuring(
            Effect.sync(() => {
              if (operationCount !== undefined) {
                attempted += 1;
              }

              update(label);
            }),
          ),
        );
      }),
    finish: () => {
      finished = true;
      live.finish();
    },
  };
};

/** The style, output and program status of the current invocation. */
export const progressContext = Effect.gen(function* () {
  return {
    ui: yield* Style,
    output: yield* Output,
    status: yield* ProgramStatus,
  } satisfies ProgressOptions;
});

/** Shows `title` with an elapsed timer while `effect` runs. */
export const withActivity = <A, E, R>(
  title: string,
  effect: Effect.Effect<A, E, R>,
  options: ProgressOptions = {},
) =>
  Effect.flatMap(progressContext, (context) =>
    Effect.suspend(() => {
      const progress = createProgress(title, undefined, { ...context, ...options });
      progress.detail("");

      return effect.pipe(Effect.ensuring(Effect.sync(() => progress.finish())));
    }),
  );

/** Counts `total` operations under `title`; `use` tracks each one. */
export const withProgress = <A, E, R>(
  title: string,
  total: number,
  use: (progress: Progress) => Effect.Effect<A, E, R>,
  options: ProgressOptions = {},
) =>
  Effect.flatMap(progressContext, (context) =>
    Effect.suspend(() => {
      const progress = createProgress(title, total, { ...context, ...options });

      return Effect.suspend(() => use(progress)).pipe(
        Effect.ensuring(Effect.sync(() => progress.finish())),
      );
    }),
  );
