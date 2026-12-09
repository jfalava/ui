/** @effect-diagnostics asyncFunction:off */
/** @effect-diagnostics newPromise:off */
import { Terminal } from "@xterm/headless";
import { Effect } from "effect";
import { describe, expect, it, vi } from "vitest";

import { Output, TerminalOutput, withProgressPaused, writeOutput } from "../src/output.ts";
import { LiveProgress, withActivity, withProgress } from "../src/progress.ts";
import { createStatusSession, ProgramStatus } from "../src/status.ts";
import { makeUi, Style } from "../src/style.ts";
import { statusRecords } from "./support/osc.ts";
import { TerminalStream } from "./support/terminal-stream.ts";

/** A terminal the live region draws on, and the rows it shows. */
const screen = () => {
  vi.stubEnv("TERM", "xterm-256color");
  const terminal = new Terminal({ cols: 80, rows: 24, allowProposedApi: true, convertEol: true });
  const stream = new TerminalStream(80, (text) => terminal.write(text));

  const rows = async () => {
    await new Promise<void>((resolve) => {
      terminal.write("", resolve);
    });

    return Array.from(
      { length: terminal.buffer.active.length },
      (_, index) => terminal.buffer.active.getLine(index)?.translateToString(true) ?? "",
    ).filter(Boolean);
  };

  return { stream, rows };
};

describe("withProgress", () => {
  it("announces once off a TTY, keeps logs and reports each finished operation", async () => {
    let written = "";
    let status = "";
    const stream = new TerminalStream(80, (text) => (written += text), false);
    const session = createStatusSession({
      app: "app",
      output: { isTTY: true, write: (chunk) => (status += chunk) },
    });

    await Effect.runPromise(
      withProgress(
        "Copy",
        3,
        (progress) =>
          Effect.forEach(["a", "b", "c"], (name) =>
            progress.track(
              `Copying ${name}`,
              Effect.sync(() => progress.log(`copied ${name}\u001b[2J\n`)),
            ),
          ),
        { stream },
      ).pipe(
        Effect.provideService(ProgramStatus, session),
        Effect.provideService(Style, makeUi({ glyphs: "ascii", color: false })),
        Effect.provideService(Output, new TerminalOutput()),
      ),
    );
    stream.destroy();

    expect(written).toBe("* Copy (3 operations)\ncopied a[2J\ncopied b[2J\ncopied c[2J\n");
    // The title names the current operation and keeps the region's percentage across operations.
    expect(statusRecords(status).map((record) => record.title)).toEqual([
      // Phase, percentage and operation arrive in one report.
      "app: Copying a 0%",
      "app: Copying a 33%",
      "app: Copying b 33%",
      "app: Copying b 66%",
      "app: Copying c 66%",
      "app: Copying c 100%",
      // The phase from before the region comes back, without a percentage or step.
      "app: Working",
    ]);
  });

  it("names the operation in msg beside the region title, preferring the item", async () => {
    let status = "";
    const stream = new TerminalStream(80, () => undefined, false);
    const session = createStatusSession({
      app: "outfitting-manager",
      titlePrefix: "Outfitting Manager",
      output: { isTTY: true, write: (chunk) => (status += chunk) },
    });
    session.begin("apply");

    await Effect.runPromise(
      withProgress(
        "Linux apply",
        3,
        (progress) =>
          progress.track(
            "Installing curl",
            Effect.sync(() => {
              progress.item("curl\u001b]0;x\u0007 8.11");
              progress.detail("Unpacking");
            }),
          ),
        { stream },
      ).pipe(Effect.provideService(ProgramStatus, session)),
    );
    stream.destroy();

    expect(statusRecords(status).map((record) => [record.title, record.msg])).toEqual([
      ["Outfitting Manager: Working", "apply: Working"],
      ["Outfitting Manager: Installing curl 0%", "apply: Linux apply · Installing curl"],
      // The item wins over the detail, sanitized like other status text.
      ["Outfitting Manager: curl ]0;x 8.11 0%", "apply: Linux apply · curl ]0;x 8.11"],
      ["Outfitting Manager: curl ]0;x 8.11 33%", "apply: Linux apply · curl ]0;x 8.11"],
      ["Outfitting Manager: Working", "apply: Working"],
    ]);
  });

  it("names a single operation in the singular", async () => {
    let written = "";
    const stream = new TerminalStream(80, (text) => (written += text), false);

    await Effect.runPromise(
      withProgress("Copy", 1, (progress) => progress.track("a", Effect.void), { stream }).pipe(
        Effect.provideService(Style, makeUi({ glyphs: "ascii", color: false })),
      ),
    );
    stream.destroy();

    expect(written).toBe("* Copy (1 operation)\n");
  });

  it("leaves the elapsed time off the first row when asked", async () => {
    vi.stubEnv("TERM", "xterm-256color");
    const draw = async (showElapsed: boolean) => {
      let written = "";
      const stream = new TerminalStream(80, (text) => (written += text));
      const live = new LiveProgress({ stream, showElapsed });
      live.update(["Building"]);
      live.finish();
      stream.destroy();

      return written;
    };

    expect(await draw(true)).toContain("Building · 0s");
    expect(await draw(false)).toContain("Building");
    expect(await draw(false)).not.toContain("·");
    vi.unstubAllEnvs();
  });

  it("finishes on a non-TTY stream that has no listener methods", () => {
    const stream = new TerminalStream(80, () => undefined, false);
    // A test fake such as `{ isTTY: false, write }` has no `off`.
    Object.defineProperty(stream, "off", { value: undefined });
    const live = new LiveProgress({ stream });
    live.update(["Building"]);
    expect(() => live.finish()).not.toThrow();
    stream.destroy();
  });

  it("draws nothing for zero operations", async () => {
    let written = "";
    const stream = new TerminalStream(80, (text) => (written += text), false);

    await Effect.runPromise(withProgress("Empty", 0, () => Effect.void, { stream }));
    stream.destroy();

    expect(written).toBe("");
  });
});

describe("live regions on one terminal", () => {
  it("hands the terminal back to the region a nested one took it from", async () => {
    const { stream, rows } = screen();
    const output = new TerminalOutput();
    const outer = new LiveProgress({ stream, output, showElapsed: false });
    outer.update(["Applying"]);
    const inner = new LiveProgress({ stream, output, showElapsed: false });
    // A region without rows takes nothing.
    inner.update([]);
    expect(await rows()).toEqual(["Applying"]);

    inner.update(["Fetching"]);
    outer.update(["Applying · 1/2"]);
    expect(await rows()).toEqual(["Fetching"]);

    inner.finish();
    expect(await rows()).toEqual(["Applying · 1/2"]);

    outer.finish();
    expect(await rows()).toEqual([]);
    stream.destroy();
  });

  it("keeps a count on screen through an activity and an empty count inside it", async () => {
    const { stream, rows } = screen();
    const seen: string[][] = [];
    const look = Effect.promise(async () => {
      seen.push(await rows());
    });

    await Effect.runPromise(
      withProgress(
        "Apply",
        2,
        (progress) =>
          Effect.gen(function* () {
            progress.update(0, 2, "");
            yield* withActivity("Fetch", look, { stream, showElapsed: false });
            yield* look;
            yield* withProgress("Nothing to do", 0, () => look, { stream });
          }),
        { stream, showElapsed: false },
      ).pipe(
        Effect.provideService(Style, makeUi({ glyphs: "ascii", color: false })),
        Effect.provideService(Output, new TerminalOutput()),
      ),
    );
    stream.destroy();

    expect(seen).toEqual([["* Fetch"], ["* Apply · 0/2 · 0%"], ["* Apply · 0/2 · 0%"]]);
    expect(await rows()).toEqual([]);
  });

  it("leaves a paused region hidden until the last pause ends, whatever is written meanwhile", async () => {
    const { stream, rows } = screen();
    const output = new TerminalOutput();
    const live = new LiveProgress({ stream, output, showElapsed: false });
    live.update(["Building"]);
    const seen: string[][] = [];
    const look = Effect.promise(async () => {
      seen.push(await rows());
    });

    await Effect.runPromise(
      // A prompt holds the terminal; a second one inside it, and a report, come and go.
      withProgressPaused(
        Effect.gen(function* () {
          yield* withProgressPaused(look);
          yield* look;
          yield* writeOutput("fetched 3 paths\n", stream);
          yield* look;
        }),
      ).pipe(Effect.provideService(Output, output)),
    );

    expect(seen).toEqual([[], [], ["fetched 3 paths"]]);
    expect(await rows()).toEqual(["fetched 3 paths", "Building"]);
    live.finish();
    stream.destroy();
  });
});

describe("writeOutput", () => {
  it("sanitizes retained text on the chosen stream", async () => {
    let written = "";
    const stream = new TerminalStream(80, (text) => (written += text), false);

    await Effect.runPromise(writeOutput("ok\u001b]0;pwned\u0007\n", stream));
    stream.destroy();

    expect(written).toBe("ok]0;pwned\n");
  });
});

describe("program status phases", () => {
  it("hands the phase back when an activity ends, so a later prompt does not resume it", async () => {
    let status = "";
    const stream = new TerminalStream(80, () => undefined, false);
    const session = createStatusSession({
      app: "app",
      output: { isTTY: true, write: (chunk) => (status += chunk) },
    });
    session.phase("Configuring");

    await Effect.runPromise(
      withActivity("Loading registry", Effect.void, { stream }).pipe(
        Effect.provideService(ProgramStatus, session),
        Effect.provideService(Output, new TerminalOutput()),
      ),
    );
    session.blocked("question", "Profile?");
    session.resume();
    stream.destroy();

    expect(statusRecords(status).map((record) => record.title)).toEqual([
      "app: Configuring",
      "app: Loading registry",
      "app: Configuring",
      "app: Profile?",
      "app: Configuring",
    ]);
  });
});
