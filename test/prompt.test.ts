import { Effect, Exit, FileSystem, Layer, Option, Path, Queue, Redacted, Terminal } from "effect";
import type { Cause } from "effect";
import { describe, expect, it } from "vitest";

import { confirm, secret, text } from "../src/cli/prompt.ts";
import { createStatusSession, ProgramStatus } from "../src/cli/status.ts";
import { makeUi, Style } from "../src/cli/style.ts";
import { statusRecords } from "./support/osc.ts";
import { TerminalStream } from "./support/terminal-stream.ts";

const key = (name: string, input?: string): Terminal.UserInput => ({
  input: Option.fromUndefinedOr(input),
  key: { name, ctrl: false, meta: false, shift: false },
});

const typed = (value: string) => value.split("").map((character) => key(character, character));

/** Runs `prompt` against scripted keys; the queue ends after them, as closed input does. */
const answer = <A, E>(
  prompt: (
    stream: NodeJS.WriteStream,
  ) => Effect.Effect<A, E, Terminal.Terminal | FileSystem.FileSystem | Path.Path>,
  keys: readonly Terminal.UserInput[],
) => {
  let drawn = "";
  let status = "";
  const stream = new TerminalStream(80, (chunk) => (drawn += chunk));
  const session = createStatusSession({
    app: "app",
    output: { isTTY: true, write: (chunk) => (status += chunk) },
  });
  session.phase("Configuring");

  const terminal = Terminal.make({
    columns: Effect.succeed(80),
    rows: Effect.succeed(24),
    size: Effect.die("unused"),
    readInput: Effect.gen(function* () {
      const queue = yield* Queue.make<Terminal.UserInput, Cause.Done>();
      yield* Queue.offerAll(queue, keys);
      yield* Queue.end(queue);

      return queue;
    }),
    readLine: Effect.die("unused"),
    display: () => Effect.die("prompts draw on the stream they are given"),
  });

  return Effect.runPromise(
    Effect.exit(prompt(stream)).pipe(
      Effect.provide(
        Layer.mergeAll(
          FileSystem.layerNoop({}),
          Path.layer,
          Layer.succeed(Terminal.Terminal, terminal),
        ),
      ),
      Effect.provideService(ProgramStatus, session),
      Effect.provideService(Style, makeUi({ glyphs: "ascii", color: false })),
    ),
  ).then((exit) => {
    stream.destroy();

    return {
      exit,
      value: Exit.isSuccess(exit) ? exit.value : undefined,
      drawn,
      records: statusRecords(status),
      session,
    };
  });
};

describe("prompts", () => {
  it("draw on the given stream with the glyph set and block the status while waiting", async () => {
    const { value, drawn, records } = await answer(
      (stream) => confirm("Apply 3 changes?", { stream }),
      [key("y", "y")],
    );

    expect(value).toBe(true);
    expect(drawn).toContain("Apply 3 changes?");
    // The ASCII set's success glyph marks the answered prompt.
    expect(drawn).toContain("+ Apply 3 changes?");
    expect(drawn).not.toContain("✔");
    expect(records.map((record) => [record.state, record.kind])).toEqual([
      ["working", undefined],
      ["blocked", "permission"],
      ["working", undefined],
    ]);
  });

  it("returns the default text on Enter and validates", async () => {
    const accepted = await answer(
      (stream) => text("Profile", { stream, default: "laptop" }),
      [key("enter")],
    );
    expect(accepted.value).toBe("laptop");

    const validated = await answer(
      (stream) =>
        text("Port", {
          stream,
          validate: (value) =>
            /^\d+$/.test(value) ? Effect.succeed(value) : Effect.fail("Enter a number."),
        }),
      [...typed("x"), key("enter"), key("backspace"), ...typed("80"), key("enter")],
    );
    expect(validated.value).toBe("80");
    expect(validated.drawn).toContain("Enter a number.");
  });

  it("masks secrets and reports auth", async () => {
    const { value, drawn, records } = await answer(
      (stream) => secret("Token", { stream }),
      [...typed("hunter2"), key("enter")],
    );

    expect(value && Redacted.value(value)).toBe("hunter2");
    expect(drawn).not.toContain("hunter2");
    expect(records[1]).toMatchObject({ state: "blocked", kind: "auth" });
  });

  it("fails with QuitError when input ends and leaves the session cancelled", async () => {
    const { exit, session } = await answer((stream) => confirm("Continue?", { stream }), []);

    expect(Exit.isFailure(exit)).toBe(true);
    expect(String(Exit.isFailure(exit) && exit.cause)).toContain("QuitError");
    expect(session.cancelled).toBe(true);
  });
});
