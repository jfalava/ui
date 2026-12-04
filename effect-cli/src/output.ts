/**
 * One terminal's retained output and the live regions drawn on it. Retained writes clear the
 * region first and redraw it after, so the two never interleave. A region claimed inside
 * another, such as an activity inside a progress count, takes the terminal until it finishes and
 * then hands it back. Prompts pause the region while they own the terminal.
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
  /** In claim order: the last one draws, the ones before it wait, paused. */
  readonly #regions: LiveRegion[] = [];
  /** How many `pause` calls are waiting for their `resume`. */
  #pauses = 0;

  /** The region that draws now. */
  get active(): LiveRegion | undefined {
    return this.#regions.at(-1);
  }

  /** `region` takes the terminal. The previous owner waits, paused, until `region` is released. */
  claim(region: LiveRegion): void {
    const current = this.active;

    if (current === region) {
      return;
    }

    current?.pause();
    this.#remove(region);
    this.#regions.push(region);

    if (this.#pauses > 0) {
      region.pause();
    }
  }

  /** Drops `region`; when it owned the terminal, the region before it draws again. */
  release(region: LiveRegion): void {
    const owned = this.active === region;
    this.#remove(region);

    if (owned && this.#pauses === 0) {
      this.active?.resume();
    }
  }

  /** Clears the live region, writes sanitized retained text, then redraws the region. */
  write(message: string, stream: NodeJS.WriteStream = process.stdout): void {
    // A paused terminal belongs to another renderer, such as a prompt: nothing is redrawn.
    const current = this.#pauses === 0 ? this.active : undefined;
    current?.pause();
    stream.write(retainedOutput(message));
    current?.resume();
  }

  /**
   * Hides the live region until the matching `resume`, for a renderer that takes the terminal,
   * such as a prompt. Pauses count: the region draws again when the last one is resumed.
   */
  pause(): void {
    if (this.#pauses === 0) {
      this.active?.pause();
    }

    this.#pauses += 1;
  }

  resume(): void {
    if (this.#pauses === 0) {
      return;
    }

    this.#pauses -= 1;

    if (this.#pauses === 0) {
      this.active?.resume();
    }
  }

  /** Invocation finalizer: stops every live region and restores the cursor. */
  finish(): void {
    // Emptied first, so a finishing region does not redraw the one before it.
    for (const region of this.#regions.splice(0).reverse()) {
      region.finish();
    }
  }

  #remove(region: LiveRegion): void {
    const index = this.#regions.indexOf(region);

    if (index !== -1) {
      this.#regions.splice(index, 1);
    }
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
      output.pause();

      return effect.pipe(Effect.ensuring(Effect.sync(() => output.resume())));
    }),
  );
