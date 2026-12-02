import { Effect } from "effect";
import { describe, expect, it, vi } from "vitest";

import { Output, TerminalOutput, writeOutput } from "../src/cli/output.ts";
import { LiveProgress, withActivity, withProgress } from "../src/cli/progress.ts";
import { createStatusSession, ProgramStatus } from "../src/cli/status.ts";
import { makeUi, Style } from "../src/cli/style.ts";
import { statusRecords } from "./support/osc.ts";
import { TerminalStream } from "./support/terminal-stream.ts";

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
    expect(statusRecords(status).map((record) => record.progress)).toEqual([
      undefined,
      "0",
      "33",
      "66",
      "100",
      // The phase from before the region comes back, without a percentage.
      undefined,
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

  it("draws nothing for zero operations", async () => {
    let written = "";
    const stream = new TerminalStream(80, (text) => (written += text), false);

    await Effect.runPromise(withProgress("Empty", 0, () => Effect.void, { stream }));
    stream.destroy();

    expect(written).toBe("");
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
