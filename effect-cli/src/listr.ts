/**
 * listr2 runs, drawn with the package's live progress region and program status. listr2 keeps
 * its execution, skip, nesting and cancellation contracts; only its UI is replaced. This is the
 * only module that imports listr2, an optional peer dependency.
 */
import { Data, Effect } from "effect";
import { Listr, ListrTaskEventType, ListrTaskState } from "listr2";
import type { ListrRenderer, ListrRendererTask, ListrTask } from "listr2";

import { TerminalOutput } from "./output.ts";
import { barLine, LiveProgress, progressContext } from "./progress.ts";
import type { ProgressOptions } from "./progress.ts";
import { terminalText } from "./sanitize.ts";
// oxlint-disable-next-line anti-slop-effect/no-service-constructor-imports -- listr2 callbacks pass no Style; makeUi() is the same default Style provides.
import { makeUi } from "./style.ts";

/** What a task reports, kept apart before listr2 flattens it into one output string. */
export interface TaskOutput {
  item(text: string): void;
  detail(text: string): void;
  progress(text: string, done: number, total: number): void;
  note(text: string): void;
  problem(text: string): void;
}

export interface ProgressRendererOptions extends ProgressOptions {
  /** Filled by the renderer for `makePhaseReporter`; `createRun` creates one per run. */
  readonly outputs?: WeakMap<object, TaskOutput> | undefined;
  /**
   * Aborted when whoever started the run gives up on it, as `runTasks` does when interrupted:
   * the renderer ends at once and draws and reports nothing a task does afterwards.
   */
  readonly signal?: AbortSignal | undefined;
}

type RenderTask = ListrRendererTask<typeof ProgressRenderer>;

export class ProgressRenderer implements ListrRenderer {
  static nonTTY = true;
  static rendererOptions: ProgressRendererOptions = {};
  static rendererTaskOptions = {};
  private live: LiveProgress | undefined;
  private previousPhase: string | undefined;
  private active: RenderTask | undefined;
  private item = "";
  private detail = "";
  private progress = "";
  private ended = false;
  private disposers: (() => void)[] = [];
  private readonly tasks: RenderTask[];
  private readonly options: ProgressRendererOptions;
  private readonly output: TerminalOutput;
  private readonly ui;

  constructor(tasks: RenderTask[], options: ProgressRendererOptions) {
    this.tasks = tasks;
    this.options = options;
    this.output = options.output ?? new TerminalOutput();
    this.ui = options.ui ?? makeUi();
  }

  render(): void {
    this.previousPhase = this.options.status?.phaseLabel;
    this.live = new LiveProgress({ ...this.options, output: this.output });
    this.subscribe(this.tasks);

    const { signal } = this.options;

    if (signal?.aborted === true) {
      this.end();
    } else if (signal !== undefined) {
      const abandon = () => this.end();
      signal.addEventListener("abort", abandon, { once: true });
      this.disposers.push(() => signal.removeEventListener("abort", abandon));
    }
  }

  /** listr2 calls this when the run settles, which may be long after the run was abandoned. */
  end(): void {
    if (this.ended) {
      return;
    }

    this.ended = true;
    this.live?.finish();
    this.disposers.forEach((dispose) => dispose());
    this.disposers = [];

    // Hand back the phase from before the run, so a later prompt does not resume a task's.
    if (this.active !== undefined && this.previousPhase !== undefined) {
      this.options.status?.phase(this.previousPhase);
    }
  }

  private draw(task: RenderTask): void {
    if (this.ended || this.active !== task) {
      return;
    }

    const { colors, glyphs } = this.ui;
    const branch: RenderTask[] = [];

    for (let node: RenderTask | undefined = task; node; node = node.parent) {
      branch.unshift(node);
    }

    const lines = branch.map((node, depth) => {
      const title = terminalText(node.title ?? "Working", 4096);

      return `${"    ".repeat(depth)}${depth === 0 ? colors.cyan(glyphs.activity) : colors.blue(glyphs.item)} ${depth === 0 ? colors.bold(title) : colors.dim(title)}`;
    });

    const depth = branch.length;

    if (this.item) {
      lines.push(`${"    ".repeat(depth)}${colors.blue(glyphs.item)} ${colors.dim(this.item)}`);
    }

    if (this.detail) {
      lines.push(
        `${"    ".repeat(depth + (this.item ? 1 : 0))}${colors.dim(`${glyphs.detail} ${this.detail}`)}`,
      );
    }

    if (this.progress) {
      lines.push(`${"    ".repeat(depth)}${this.progress}`);
    }

    this.live?.update(lines);
  }

  private subscribe(tasks: RenderTask[]): void {
    const { status } = this.options;

    for (const task of tasks) {
      const output: TaskOutput = {
        item: (text) => {
          this.item = terminalText(text, 4096);
          this.detail = "";
          this.draw(task);
        },
        detail: (text) => {
          this.detail = terminalText(text, 4096);
          this.draw(task);
        },
        progress: (text, done, total) => {
          this.progress = text;
          status?.progress(done, total);
          this.draw(task);
        },
        note: (text) => this.output.write(`${this.ui.note(text)}\n`),
        problem: (text) => this.output.write(`${this.ui.error(text)}\n`, process.stderr),
      };

      this.options.outputs?.set(task, output);

      const state = (next: ListrTaskState) => {
        if (next === ListrTaskState.STARTED) {
          this.active = task;
          this.item = this.detail = this.progress = "";
          this.live?.resume();
          status?.phase(task.title ?? "Working");

          if (this.live?.isTTY === false && this.options.announceNonTTY !== false) {
            this.output.write(
              `${this.ui.glyphs.activity} ${terminalText(task.title ?? "Working", 4096)}\n`,
              this.live.stream,
            );
          }

          this.draw(task);
        } else if (next === ListrTaskState.CANCELLED) {
          status?.cancel();
          status?.close("idle");
          this.live?.finish();
        } else if (next === ListrTaskState.FAILED) {
          // The command boundary prints the original error once, after clearing progress.
          this.live?.pause();
        } else if (next === ListrTaskState.COMPLETED || next === ListrTaskState.SKIPPED) {
          if (this.active === task) {
            this.live?.pause();
          }
        }
      };

      const title = () => this.draw(task);
      const transient = (text: string) => output.detail(text);
      const subtasks = (children: RenderTask[]) => this.subscribe(children);
      task.on(ListrTaskEventType.STATE, state);
      task.on(ListrTaskEventType.TITLE, title);
      task.on(ListrTaskEventType.OUTPUT, transient);
      task.on(ListrTaskEventType.SUBTASK, subtasks);
      this.disposers.push(() => {
        task.off(ListrTaskEventType.STATE, state);
        task.off(ListrTaskEventType.TITLE, title);
        task.off(ListrTaskEventType.OUTPUT, transient);
        task.off(ListrTaskEventType.SUBTASK, subtasks);
        this.options.outputs?.delete(task);
      });
    }
  }
}

export type RunContext = object;

export type ProgressListr<Ctx extends RunContext> = Listr<
  Ctx,
  typeof ProgressRenderer,
  typeof ProgressRenderer
>;

/** A sequential run that stops at the first error, drawn by `ProgressRenderer`. */
export const createRun = <Ctx extends RunContext>(
  tasks: ListrTask<Ctx, typeof ProgressRenderer, typeof ProgressRenderer>[],
  options: ProgressOptions & { readonly signal?: AbortSignal | undefined } = {},
): ProgressListr<Ctx> => {
  const rendererOptions: ProgressRendererOptions = {
    ...options,
    output: options.output ?? new TerminalOutput(),
    outputs: new WeakMap(),
  };

  return new Listr<Ctx, typeof ProgressRenderer, typeof ProgressRenderer>(tasks, {
    renderer: ProgressRenderer,
    fallbackRenderer: ProgressRenderer,
    rendererOptions,
    fallbackRendererOptions: rendererOptions,
    concurrent: false,
    exitOnError: true,
  });
};

export class ListrRunError extends Data.TaggedError("ListrRunError")<{
  readonly cause: unknown;
}> {}

/** `task`, unless `signal` has aborted by the time its turn comes. */
const unlessAborted = <Ctx extends RunContext>(
  task: ListrTask<Ctx, typeof ProgressRenderer, typeof ProgressRenderer>,
  signal: AbortSignal,
): ListrTask<Ctx, typeof ProgressRenderer, typeof ProgressRenderer> => {
  const { enabled = true } = task;

  return {
    ...task,
    // listr2 asks again when the task's turn comes, and passes over a disabled task silently.
    enabled: (ctx) => !signal.aborted && (typeof enabled === "function" ? enabled(ctx) : enabled),
  };
};

/**
 * Runs `tasks` with the invocation's style, output and program status.
 *
 * Interrupting the effect ends the run's display and status reports at once, and no later task
 * starts. The task in flight cannot be stopped from outside: it finishes on its own, subtasks
 * included, as any Promise does. (listr2's own `cancel` would stop waiting for it too, and then
 * exit the process, which an Effect interruption must not do.)
 */
export const runTasks = <Ctx extends RunContext>(
  tasks: ListrTask<Ctx, typeof ProgressRenderer, typeof ProgressRenderer>[],
  options: ProgressOptions & { readonly ctx?: Ctx | undefined } = {},
): Effect.Effect<Ctx, ListrRunError> =>
  Effect.flatMap(progressContext, (context) => {
    const { ctx, ...rest } = options;
    const output = rest.output ?? context.output;

    return Effect.tryPromise({
      try: (signal) =>
        createRun(
          tasks.map((task) => unlessAborted(task, signal)),
          { ...context, ...rest, output, signal },
        ).run(ctx),
      catch: (cause) => new ListrRunError({ cause }),
    });
  });

export interface PhaseReporter {
  /** Current item, one level below the phase. Replaces the previous item. */
  item(text: string): void;
  /** Current subprocess, one level below the item. Replaces the previous detail. */
  detail(text: string): void;
  /** Retained report on stdout, not a status update. */
  note(text: string): void;
  /** Retained diagnostic on stderr. */
  problem(text: string): void;
  progress(done: number, total: number, counts?: readonly (readonly [string, number])[]): void;
}

interface ReporterListrTask {
  readonly rendererOptions?: ProgressRendererOptions | undefined;
  readonly listr?: { readonly parentTask?: ReporterListrTask | undefined } | undefined;
}

/** A listr2 task wrapper. Other renderers receive plain task output. */
export interface ReporterTask {
  output: unknown;
  readonly task?: ReporterListrTask | undefined;
}

/**
 * The run's renderer options. listr2 merges subtask options shallowly, so a subtask run given
 * its own `rendererOptions` loses `outputs`; the run's options are then found on a parent task.
 */
const runOptions = (task: ReporterListrTask | undefined) => {
  for (let current = task; current !== undefined; current = current.listr?.parentTask) {
    if (current.rendererOptions?.outputs !== undefined) {
      return current.rendererOptions;
    }
  }

  return task?.rendererOptions;
};

export const makePhaseReporter = (task: ReporterTask): PhaseReporter => {
  let startedAt: number | undefined;
  const options = runOptions(task.task);
  const output = task.task === undefined ? undefined : options?.outputs?.get(task.task);
  const ui = options?.ui ?? makeUi();

  return {
    item(text) {
      if (output) {
        output.item(text);
      } else {
        task.output = text;
      }
    },
    detail(text) {
      if (output) {
        output.detail(text);
      } else {
        task.output = ui.colors.dim(text);
      }
    },
    note(text) {
      if (output) {
        output.note(text);
      } else {
        task.output = text;
      }
    },
    problem(text) {
      if (output) {
        output.problem(text);
      } else {
        task.output = ui.error(text);
      }
    },
    progress(done, total, counts) {
      startedAt ??= Date.now();
      const text = barLine({ done, total, counts, startedAt }, ui);

      if (output) {
        output.progress(text, done, total);
      } else {
        task.output = text;
      }
    },
  };
};
