import { Effect, Exit, FileSystem, Layer, Option, Path, Queue, Redacted, Terminal } from "effect";
import type { Cause } from "effect";
import { describe, expect, it } from "vitest";

import {
  confirm,
  multiSelect,
  PromptIO,
  PromptUnavailableError,
  secret,
  text,
} from "../src/cli/prompt.ts";
import type { AskOptions } from "../src/cli/prompt.ts";
import { createStatusSession, ProgramStatus } from "../src/cli/status.ts";
import { makeUi, Style } from "../src/cli/style.ts";
import { statusRecords } from "./support/osc.ts";
import { TerminalStream } from "./support/terminal-stream.ts";

const key = (name: string, input?: string): Terminal.UserInput => ({
  input: Option.fromUndefinedOr(input),
  key: { name, ctrl: false, meta: false, shift: false },
});

const typed = (value: string) => value.split("").map((character) => key(character, character));

/**
 * Runs `prompt` against scripted keys; the queue ends after them, as closed input does. With
 * `via: "options"` the call gets its stream and input; with `via: "context"` it gets neither and
 * `PromptIO` points it at the test `Terminal`, as a deep call chain would.
 */
const answer = <A, E>(
  prompt: (
    io: AskOptions,
  ) => Effect.Effect<A, E, Terminal.Terminal | FileSystem.FileSystem | Path.Path>,
  keys: readonly Terminal.UserInput[],
  isTTY = true,
  via: "options" | "context" = "options",
) => {
  let drawn = "";
  let displayed = "";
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
    display: (text) =>
      Effect.sync(() => {
        displayed += text;
      }),
  });

  return Effect.runPromise(
    Effect.exit(prompt(via === "options" ? { stream, input: { isTTY } } : {})).pipe(
      Effect.provideService(PromptIO, { input: { isTTY: via === "context" && isTTY } }),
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
      displayed,
      records: statusRecords(status),
      session,
    };
  });
};

describe("prompts", () => {
  it("draw on the given stream with the glyph set and block the status while waiting", async () => {
    const { value, drawn, displayed, records } = await answer(
      (io) => confirm("Apply 3 changes?", io),
      [key("y", "y")],
    );

    expect(value).toBe(true);
    expect(displayed).toBe("");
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
      (io) => text("Profile", { ...io, default: "laptop" }),
      [key("enter")],
    );
    expect(accepted.value).toBe("laptop");

    // The default is an editable pre-fill: typed text edits it rather than replacing it.
    const edited = await answer(
      (io) => text("Profile", { ...io, default: "lap" }),
      [...typed("top"), key("enter")],
    );
    expect(edited.value).toBe("laptop");

    const validated = await answer(
      (io) =>
        text("Port", {
          ...io,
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
      (io) => secret("Token", io),
      [...typed("hunter2"), key("enter")],
    );

    expect(value && Redacted.value(value)).toBe("hunter2");
    expect(drawn).not.toContain("hunter2");
    expect(records[1]).toMatchObject({ state: "blocked", kind: "auth" });
  });

  it("fails with QuitError when input ends and leaves the session cancelled", async () => {
    const { exit, session } = await answer((io) => confirm("Continue?", io), []);

    expect(Exit.isFailure(exit)).toBe(true);
    expect(String(Exit.isFailure(exit) && exit.cause)).toContain("QuitError");
    expect(session.cancelled).toBe(true);
  });

  it("refuses to run without a TTY, before drawing or changing the status", async () => {
    const { exit, drawn, records, session } = await answer(
      (io) => confirm("Continue?", io),
      [key("y", "y")],
      false,
    );

    expect(Exit.isFailure(exit) && String(exit.cause)).toContain("needs an interactive terminal");
    expect(
      Exit.isFailure(exit) &&
        exit.cause.reasons.some(
          (reason) => "error" in reason && reason.error instanceof PromptUnavailableError,
        ),
    ).toBe(true);
    expect(drawn).toBe("");
    expect(records.map((record) => record.state)).toEqual(["working"]);
    expect(session.cancelled).toBe(false);
  });

  it("run through PromptIO and the provided Terminal when a caller passes no options", async () => {
    const { value, drawn, displayed } = await answer(
      (io) =>
        multiSelect(
          "Profiles",
          [
            { title: "laptop", value: "laptop", selected: true },
            { title: "desktop", value: "desktop" },
            { title: "server", value: "server", selected: true },
          ],
          io,
        ),
      [key("enter")],
      true,
      "context",
    );

    expect(value).toEqual(["laptop", "server"]);
    expect(drawn).toBe("");
    expect(displayed).toContain("Profiles");
    expect(displayed).toContain("[x]");
  });

  it("take the TTY check from PromptIO", async () => {
    const { exit, displayed } = await answer(
      (io) => confirm("Continue?", io),
      [],
      false,
      "context",
    );

    expect(Exit.isFailure(exit) && String(exit.cause)).toContain("needs an interactive terminal");
    expect(displayed).toBe("");
  });

  it("hold a multi-select to its minimum", async () => {
    const { value, displayed } = await answer(
      (io) => multiSelect("Sources", [{ title: "nix", value: "nix" }], { ...io, min: 1 }),
      [key("enter")],
      true,
      "context",
    );

    // Enter with nothing chosen is refused; input then ends, so no value is returned.
    expect(value).toBeUndefined();
    expect(displayed).toContain("At least 1 are required");
  });
});
