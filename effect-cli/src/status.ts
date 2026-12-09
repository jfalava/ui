/**
 * @effect-diagnostics nodeBuiltinImport:off — Reports must flush synchronously before exit.
 *
 * Program status for one foreground invocation: OSC 7501 revision 0.4
 * (https://www.superlogical.com/rex/docs/build/program-status) for the root record, an OSC 2
 * window title that mirrors it, and terminal bells when reporting is off.
 */
import { writeSync } from "node:fs";

import { Cause, Config, Context, Data, Effect, Exit, Schema, Terminal } from "effect";

import { terminalText, utf8Length } from "./sanitize.ts";

export const PROGRAM_STATES = ["idle", "working", "blocked", "done", "error", "clear"] as const;
export const BLOCKED_KINDS = ["permission", "question", "auth"] as const;

export type ProgramState = (typeof PROGRAM_STATES)[number];
export type BlockedKind = (typeof BLOCKED_KINDS)[number];

const APP_PATTERN = /^[A-Za-z0-9_.+-]{1,32}$/;

const singleLine = (limit: number) =>
  Schema.String.check(
    Schema.makeFilter((value) =>
      // oxlint-disable-next-line no-control-regex -- OSC text explicitly forbids C0, DEL and C1.
      /[\u0000-\u001f\u007f-\u009f]/u.test(value)
        ? "Text must not contain control characters."
        : utf8Length(value) <= limit || `Text exceeds ${limit} UTF-8 bytes.`,
    ),
  );

/** One complete report. The terminal keeps exactly these keys; nothing carries over. */
export const ProgramStatusReport = Schema.Struct({
  state: Schema.Literals(PROGRAM_STATES),
  id: Schema.optional(
    Schema.String.check(
      Schema.isPattern(/^[A-Za-z0-9_.+-]{1,32}(?:\/[A-Za-z0-9_.+-]{1,32}){0,7}$/),
      Schema.isMaxLength(128),
    ),
  ),
  kind: Schema.optional(Schema.Literals(BLOCKED_KINDS)),
  progress: Schema.optional(Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 100 }))),
  app: Schema.optional(Schema.String.check(Schema.isPattern(APP_PATTERN))),
  title: Schema.optional(singleLine(192)),
  message: Schema.optional(singleLine(2048)),
}).check(
  Schema.makeFilter((report) => {
    if (report.kind !== undefined && report.state !== "blocked") {
      return "kind requires state blocked.";
    }

    if (report.progress !== undefined && report.state !== "working" && report.state !== "blocked") {
      return "progress requires state working or blocked.";
    }

    if (
      report.state === "clear" &&
      (report.app !== undefined || report.title !== undefined || report.message !== undefined)
    ) {
      return "state clear accepts only id, not metadata.";
    }

    return true;
  }),
);

export type ProgramStatusReport = typeof ProgramStatusReport.Type;

/** `st` is `ESC \`; `bel` is for terminals that only accept BEL. */
export type StatusTerminator = "st" | "bel";

export class ProgramStatusError extends Data.TaggedError("ProgramStatusError")<{
  readonly message: string;
}> {}

const base64 = (text: string): string => Buffer.from(text, "utf8").toString("base64");

const format = (report: ProgramStatusReport, terminator: StatusTerminator): string => {
  const pairs = [`state=${report.state}`];

  for (const key of ["id", "kind", "progress", "app", "title", "message"] as const) {
    const value = report[key];

    if (value !== undefined) {
      const encoded = key === "title" || key === "message" ? base64(String(value)) : String(value);
      pairs.push(`${key === "message" ? "msg" : key}=${encoded}`);
    }
  }

  return `\u001b]7501;${pairs.join(":")}${terminator === "bel" ? "\u0007" : "\u001b\\"}`;
};

const decodeReport = Schema.decodeExit(ProgramStatusReport);

/** Validates `report` against the protocol's grammar and limits, then encodes it. */
export const encodeReport = (
  report: ProgramStatusReport,
  terminator: StatusTerminator = "st",
): Effect.Effect<string, ProgramStatusError> =>
  Schema.decodeEffect(ProgramStatusReport)(report).pipe(
    Effect.mapError((cause) => new ProgramStatusError({ message: cause.message })),
    Effect.map((valid) => format(valid, terminator)),
  );

/** Where reports go. `isTTY` is read on every write decision, not once. */
export interface StatusOutput {
  readonly isTTY?: boolean | undefined;
  write(chunk: string): void;
}

const fdOutput = (fd: 1 | 2, stream: () => NodeJS.WriteStream): StatusOutput => ({
  get isTTY() {
    return stream().isTTY === true;
  },
  write: (chunk) => {
    const bytes = Buffer.from(chunk);
    let offset = 0;

    while (offset < bytes.length) {
      offset += writeSync(fd, bytes, offset, bytes.length - offset);
    }
  },
});

/** Synchronous stderr, so the final report lands before the process exits. The default. */
export const stderrOutput = (): StatusOutput => fdOutput(2, () => process.stderr);

/** Synchronous stdout, for commands whose output is the report itself. */
export const stdoutOutput = (): StatusOutput => fdOutput(1, () => process.stdout);

/** Writes one validated report. */
export const emitReport = (
  report: ProgramStatusReport,
  options: { readonly terminator?: StatusTerminator; readonly output?: StatusOutput } = {},
): Effect.Effect<void, ProgramStatusError> =>
  encodeReport(report, options.terminator).pipe(
    Effect.flatMap((sequence) =>
      Effect.try({
        try: () => (options.output ?? stderrOutput()).write(sequence),
        catch: (cause) =>
          new ProgramStatusError({ message: `Could not write program status: ${String(cause)}` }),
      }),
    ),
  );

/** One password bell or two error bells, only on a TTY. */
export type TerminalAlert = "password-required" | "error";

export const ringBell = (alert: TerminalAlert, output: StatusOutput = stderrOutput()): void => {
  if (output.isTTY === true) {
    output.write("\u0007".repeat(alert === "error" ? 2 : 1));
  }
};

export type CloseOutcome = "done" | "idle" | "error";

/** One invocation's root record. Every method is synchronous and never throws. */
/**
 * One invocation's root record. Every member is synchronous, never throws and can be passed as a
 * callback on its own (`onResume: session.resume`).
 */
export interface StatusSession {
  /** Set by `cancel`; the final report is `idle`. */
  readonly cancelled: boolean;
  /** Starts reporting with `Working`. `command` (such as `nix switch`) prefixes each `msg`. */
  readonly begin: (command?: string) => void;
  /** The current phase label, `Working` until one is set. */
  readonly phaseLabel: string;
  /** Starts reporting. A new label drops the previous percentage. Clears the step. */
  readonly phase: (label: string) => void;
  /**
   * The current operation within the phase, or `undefined` for none. It names the window title
   * and joins the phase in `msg` (`<command>: <phase> · <step>`), and keeps the percentage.
   */
  readonly step: (label: string | undefined) => void;
  /** Percentage of the current phase; a zero or non-finite total reports indeterminate. */
  readonly progress: (done: number, total: number) => void;
  /**
   * Sets the phase, step and percentage together and writes one report, as `phase`, `progress`
   * and `step` in turn would but without the intermediate reports.
   */
  readonly report: (update: StatusUpdate) => void;
  readonly blocked: (kind: BlockedKind, label: string) => void;
  /** Leaves `blocked` and reports the phase and percentage, or the rest, from before it. */
  readonly resume: () => void;
  /**
   * Reports `idle`: the program is at rest, waiting for the user's next instruction, as a
   * full-screen view between commands is. `phase`, `step`, `progress` and `report` end the rest;
   * `blocked` interrupts it and `resume` returns to it. A session that closes at rest reports
   * `clear`, since the user has seen everything and `done` would call them back.
   */
  readonly idle: (label: string) => void;
  readonly cancel: () => void;
  /** Kept for the final report's `msg`; `hasErrors` makes the outcome `error`. */
  readonly summary: (message: string, hasErrors?: boolean) => void;
  /**
   * `password-required` blocks for `auth`; `error` reports `error` and keeps it until close,
   * ignoring later phases and progress. Rings bells instead when reporting is off on a TTY.
   */
  readonly alert: (alert: TerminalAlert) => void;
  /**
   * Writes the final report and hands the window title back. Later calls do nothing. `done` at
   * rest (see `idle`) clears the records instead.
   */
  readonly close: (outcome?: CloseOutcome) => void;
}

export interface StatusUpdate {
  readonly phase: string;
  /** Default: no step. */
  readonly step?: string | undefined;
  /** With `total`, the percentage; without, it carries over unless the phase changes. */
  readonly done?: number | undefined;
  readonly total?: number | undefined;
}

export interface StatusSessionOptions {
  /** OSC 7501 `app`, such as `manifold`: `[A-Za-z0-9_.+-]{1,32}`. */
  readonly app: string;
  /** Window title and record title prefix, as in `Outfitting Manager: Building`. Default: `app`. */
  readonly titlePrefix?: string | undefined;
  /** Default: synchronous stderr. */
  readonly output?: StatusOutput | undefined;
  /** Turns reports off and leaves only bells, as `TERM=dumb` or the app's opt-out does. */
  readonly disabled?: boolean | undefined;
}

export const createStatusSession = (options: StatusSessionOptions): StatusSession => {
  const output = options.output ?? stderrOutput();
  const prefix = terminalText(options.titlePrefix ?? options.app, 64);
  let enabled = output.isTTY === true && options.disabled !== true;
  let begun = false;
  let command: string | undefined;
  let phase = "Working";
  let step: string | undefined;
  let percentage: number | undefined;
  let blocked: { readonly kind: BlockedKind; readonly label: string } | undefined;
  let resting: string | undefined;
  let failed = false;
  let summary: string | undefined;
  let errors = false;
  let cancelled = false;
  let closed = false;
  let previous: string | undefined;

  const write = (chunk: string): boolean => {
    try {
      output.write(chunk);

      return true;
    } catch {
      // A closed terminal must not fail the command or its cleanup.
      enabled = false;

      return false;
    }
  };

  /**
   * The window title goes first so the tab label never lags the record. The final report keeps
   * its record and then resets the title, since terminals such as Rex name the tab after it.
   */
  const publish = (
    state: Exclude<ProgramState, "clear">,
    label: string,
    final = false,
    messageLabel = label,
  ) => {
    if (!enabled || !begun) {
      return;
    }

    const progress = state === "working" || state === "blocked" ? percentage : undefined;
    const suffix = progress === undefined ? "" : ` ${progress}%`;
    const title = terminalText(`${prefix}: ${label}`, 192 - utf8Length(suffix)) + suffix;

    const message =
      final && summary !== undefined
        ? summary
        : terminalText(command ? `${command}: ${messageLabel}` : messageLabel, 2048);

    const report = decodeReport({
      state,
      app: options.app,
      title,
      message,
      kind: state === "blocked" ? blocked?.kind : undefined,
      progress,
    });

    if (Exit.isFailure(report)) {
      return;
    }

    const sequence = format(report.value, "st");

    if (sequence === previous && !final) {
      return;
    }

    if (write(final ? `${sequence}\u001b]2;\u001b\\` : `\u001b]2;${title}\u001b\\${sequence}`)) {
      previous = sequence;
    }
  };

  const current = () => {
    if (failed) {
      publish("error", "Failed");
    } else if (blocked !== undefined) {
      publish("blocked", blocked.label);
    } else if (resting !== undefined) {
      publish("idle", resting);
    } else {
      publish("working", step ?? phase, false, step === undefined ? phase : `${phase} · ${step}`);
    }
  };

  const setPhase = (label: string) => {
    begun = true;
    resting = undefined;
    const next = terminalText(label);

    if (next !== phase) {
      percentage = undefined;
    }

    phase = next;
    step = undefined;
  };

  const setStep = (label: string | undefined) => {
    resting = undefined;
    step = label === undefined ? undefined : terminalText(label) || undefined;
  };

  const setProgress = (done: number, total: number) => {
    resting = undefined;
    percentage =
      total > 0 && Number.isFinite(total) && Number.isFinite(done)
        ? Math.floor((Math.max(0, Math.min(done, total)) * 100) / total)
        : undefined;
  };

  const block = (kind: BlockedKind, label: string) => {
    begun = true;
    blocked = { kind, label: terminalText(label) };
    current();
  };

  return {
    get cancelled() {
      return cancelled;
    },
    get phaseLabel() {
      return phase;
    },
    begin: (name) => {
      if (closed || begun) {
        return;
      }

      begun = true;
      command = name === undefined ? undefined : terminalText(name) || undefined;
      current();
    },
    phase: (label) => {
      if (!closed && !failed) {
        setPhase(label);
        current();
      }
    },
    step: (label) => {
      if (!closed && !failed) {
        setStep(label);
        current();
      }
    },
    progress: (done, total) => {
      if (!closed && !failed) {
        setProgress(done, total);
        current();
      }
    },
    report: (update) => {
      if (closed || failed) {
        return;
      }

      setPhase(update.phase);

      if (update.done !== undefined && update.total !== undefined) {
        setProgress(update.done, update.total);
      }

      setStep(update.step);
      current();
    },
    blocked: (kind, label) => {
      if (!closed && !failed) {
        block(kind, label);
      }
    },
    resume: () => {
      if (!closed && blocked !== undefined) {
        blocked = undefined;
        current();
      }
    },
    idle: (label) => {
      if (!closed && !failed) {
        begun = true;
        resting = terminalText(label);
        current();
      }
    },
    cancel: () => {
      if (!closed) {
        cancelled = true;
      }
    },
    summary: (message, hasErrors = false) => {
      if (!closed) {
        summary = terminalText(message, 2048);
        errors ||= hasErrors;
      }
    },
    alert: (alert) => {
      if (closed) {
        return;
      }

      // A session that has not begun reports nothing, but the bell is not a report.
      if (begun) {
        if (alert === "error") {
          failed = true;
          blocked = undefined;
          current();
        } else if (!failed) {
          block("auth", "Password required");
        }
      }

      if (!enabled) {
        try {
          ringBell(alert, output);
        } catch {
          // A closed terminal must not replace the original command result.
        }
      }
    },
    close: (outcome = "done") => {
      if (closed) {
        return;
      }

      closed = true;

      // The protocol reports a cancelled program as idle, whatever failed before the cancel.
      if (cancelled || outcome === "idle") {
        summary = undefined;
        publish("idle", "Cancelled", true);
      } else if (failed || outcome === "error") {
        publish("error", "Failed", true);
      } else if (errors) {
        publish("error", "Completed with errors", true);
      } else if (resting !== undefined && blocked === undefined) {
        if (enabled && begun) {
          write(`${format({ state: "clear" }, "st")}\u001b]2;\u001b\\`);
        }
      } else {
        publish("done", "Done", true);
      }
    },
  };
};

export interface StatusConfig {
  readonly app: string;
  readonly titlePrefix?: string | undefined;
  /** An environment variable that turns reports off when set to `0`, such as `MANIFOLD_PROGRAM_STATUS`. */
  readonly disableEnv?: string | undefined;
  readonly output?: StatusOutput | undefined;
}

const envValue = (name: string) =>
  Config.String(name).pipe(
    Config.withDefault(""),
    Effect.orElseSucceed(() => ""),
  );

/**
 * Reads `TERM` and `disableEnv` through the current ConfigProvider. An `app` outside the
 * protocol's character set is a programming error and dies.
 */
export const makeStatusSession = Effect.fnUntraced(function* (config: StatusConfig) {
  if (!APP_PATTERN.test(config.app)) {
    return yield* Effect.die(
      new ProgramStatusError({ message: `Invalid program status app: ${config.app}` }),
    );
  }

  const term = yield* envValue("TERM");
  const optOut = config.disableEnv === undefined ? "" : yield* envValue(config.disableEnv);

  return createStatusSession({ ...config, disabled: term === "dumb" || optOut === "0" });
});

/** Reports nothing; alerts still ring bells on a TTY stderr. */
const inertSession = (): StatusSession => ({
  cancelled: false,
  phaseLabel: "Working",
  begin: () => undefined,
  phase: () => undefined,
  step: () => undefined,
  report: () => undefined,
  progress: () => undefined,
  blocked: () => undefined,
  resume: () => undefined,
  idle: () => undefined,
  cancel: () => undefined,
  summary: () => undefined,
  alert: (alert) => {
    try {
      ringBell(alert);
    } catch {
      // A closed terminal must not replace the original command result.
    }
  },
  close: () => undefined,
});

/** The invocation's session. Library code that runs outside `withProgramStatus` gets bells only. */
export const ProgramStatus = Context.Reference<StatusSession>(
  "@jfalava/ui-effect-cli/status/ProgramStatus",
  { defaultValue: inertSession },
);

const isQuitOnly = (cause: Cause.Cause<unknown>): boolean =>
  cause.reasons.some(Cause.isFailReason) &&
  cause.reasons.every(
    (reason) =>
      Cause.isInterruptReason(reason) ||
      (Cause.isFailReason(reason) && Terminal.isQuitError(reason.error)),
  );

const outcomeOf = (exit: Exit.Exit<unknown, unknown>): CloseOutcome =>
  Exit.isSuccess(exit)
    ? Number(process.exitCode ?? 0) === 0
      ? "done"
      : "error"
    : Cause.hasInterruptsOnly(exit.cause) || isQuitOnly(exit.cause)
      ? "idle"
      : "error";

/**
 * Runs `effect` as the invocation that owns the root record and closes it after the effect and
 * its finalizers: `done`, `error` on failure or a non-zero `process.exitCode`, `idle` on
 * interruption or a prompt quit. Status never changes the effect's result.
 */
export const withProgramStatus =
  (config: StatusConfig) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>): Effect.Effect<A, E, R> =>
    Effect.gen(function* () {
      const session = yield* makeStatusSession(config);

      // BunRuntime.runMain installs its signal handlers after starting the fiber.
      return yield* Effect.yieldNow.pipe(
        Effect.andThen(effect),
        Effect.provideService(ProgramStatus, session),
        Effect.onExit((exit) => Effect.sync(() => session.close(outcomeOf(exit)))),
      );
    });

/**
 * Reports `blocked` while `effect` waits for the user and resumes afterwards. A prompt quit or an
 * interruption marks the session cancelled even when the caller catches the error.
 */
export const withInput = Effect.fnUntraced(function* <A, E, R>(
  effect: Effect.Effect<A, E, R>,
  kind: BlockedKind = "question",
  label = "Waiting for input",
) {
  const session = yield* ProgramStatus;
  session.blocked(kind, label);

  return yield* effect.pipe(
    Effect.tapError((error) =>
      Effect.sync(() => {
        if (Terminal.isQuitError(error)) {
          session.cancel();
        }
      }),
    ),
    Effect.onExit((exit) =>
      Effect.sync(() => {
        if (Exit.isFailure(exit) && Cause.hasInterruptsOnly(exit.cause)) {
          session.cancel();
        }

        session.resume();
      }),
    ),
  );
});
