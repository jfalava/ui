/**
 * One terminal's retained output and the live region that currently owns it. Retained writes
 * clear the region first and redraw it after, so the two never interleave. Prompts pause the
 * region while they own the terminal.
 */
import { Context, Effect } from "effect";

import { retainedOutput } from "./sanitize.ts";

/** A redrawable region of the terminal, such as a live progress display. */
export interface LiveRegion {
  pause(): void;
  resume(): void;
  finish(): void;
}

/** Use one per invocation; `Output` provides it to Effect code. */
export class TerminalOutput {
  #active: LiveRegion | undefined;

  get active(): LiveRegion | undefined {
    return this.#active;
  }

  /** A new region replaces the previous owner. */
  claim(region: LiveRegion): void {
    if (this.#active !== region) {
      this.#active?.finish();
      this.#active = region;
    }
  }

  release(region: LiveRegion): void {
    if (this.#active === region) {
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
export const Output = Context.Reference<TerminalOutput>("@jfalava/ui-effect-cli/output/Output", {
  defaultValue: () => new TerminalOutput(),
});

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
