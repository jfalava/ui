/** @effect-diagnostics asyncFunction:off */
/** @effect-diagnostics nodeBuiltinImport:off */
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";

import { ConfigProvider, Effect, Match, Terminal } from "effect";
import { describe, expect, it, vi } from "vitest";

import {
  createStatusSession,
  encodeReport,
  makeStatusSession,
  ProgramStatus,
  ringBell,
  withInput,
  withProgramStatus,
} from "../src/status.ts";
import type { ProgramStatusReport, StatusSessionOptions } from "../src/status.ts";
import { oscPayloads, statusRecords } from "./support/osc.ts";

const encode = (report: ProgramStatusReport) => Effect.runPromise(encodeReport(report));

describe("OSC 7501 reports", () => {
  it("encodes all fields, progress zero, Unicode and delimiters", async () => {
    expect(
      await encode({
        state: "blocked",
        id: "build/approval",
        kind: "auth",
        progress: 0,
        app: "manifold",
        title: "café",
        message: "a:b;c=d",
      }),
    ).toBe(
      "\u001b]7501;state=blocked:id=build/approval:kind=auth:progress=0:app=manifold:title=Y2Fmw6k=:msg=YTpiO2M9ZA==\u001b\\",
    );
    expect(await Effect.runPromise(encodeReport({ state: "done" }, "bel"))).toBe(
      "\u001b]7501;state=done\u0007",
    );
  });

  it("does not retain metadata or percentages across reports", async () => {
    await encode({ state: "working", app: "manifold", id: "build", title: "Build", progress: 37 });
    expect(await encode({ state: "working", id: "build" })).toBe(
      "\u001b]7501;state=working:id=build\u001b\\",
    );
  });

  it("enforces UTF-8 limits at the boundary, including a maximum-sized report", async () => {
    const report: ProgramStatusReport = {
      state: "blocked",
      kind: "permission",
      progress: 100,
      id: ["a".repeat(32), "b".repeat(32), "c".repeat(32), "d".repeat(29)].join("/"),
      app: "a".repeat(32),
      title: "é".repeat(96),
      message: "é".repeat(1024),
    };

    expect(Buffer.byteLength(await encode(report))).toBeLessThan(4096);
    await expect(encode({ ...report, title: `${report.title}a` })).rejects.toThrow(
      "192 UTF-8 bytes",
    );
    await expect(encode({ ...report, message: `${report.message}a` })).rejects.toThrow(
      "2048 UTF-8 bytes",
    );
    await expect(encode({ ...report, id: `${report.id}a` })).rejects.toThrow("at most 128");
  });

  it.each([
    { state: "done", progress: 0 },
    { state: "working", kind: "question" },
    { state: "working", progress: -1 },
    { state: "working", progress: 101 },
    { state: "working", progress: 1.5 },
    { state: "clear", message: "ignored?" },
    { state: "idle", app: "a".repeat(33) },
    { state: "idle", app: "manifold\n" },
    { state: "idle", id: "build\n" },
    { state: "idle", id: "build//test" },
    { state: "idle", id: Array(9).fill("a").join("/") },
    { state: "idle", id: "a".repeat(33) },
    { state: "idle", message: "line\nbreak" },
    { state: "idle", title: "control\u009f" },
  ] satisfies ProgramStatusReport[])("rejects invalid report %j", async (report) => {
    // oxlint-disable-next-line vitest/require-to-throw-message -- each row trips a different validator; the case is that the report is refused.
    await expect(encode(report)).rejects.toThrow();
  });
});

const capture = (options: Partial<StatusSessionOptions> & { isTTY?: boolean | undefined } = {}) => {
  const chunks: string[] = [];
  const session = createStatusSession({
    app: "outfitting-manager",
    titlePrefix: "Outfitting Manager",
    output: {
      isTTY: "isTTY" in options ? options.isTTY : true,
      write: (chunk) => chunks.push(chunk),
    },
    disabled: options.disabled,
  });

  return { session, chunks, records: () => statusRecords(chunks.join("")) };
};

describe("status session", () => {
  it("reports complete root records with matching window titles, progress and completion", () => {
    const { session, chunks, records } = capture();
    session.begin("nix switch");
    session.phase("Building");
    session.progress(1, 3);
    session.alert("password-required");
    session.resume();
    session.phase("Publishing lock");
    session.close();

    const all = records();
    expect(all.map((record) => [record.state, record.title, record.progress])).toEqual([
      ["working", "Outfitting Manager: Working", undefined],
      ["working", "Outfitting Manager: Building", undefined],
      ["working", "Outfitting Manager: Building 33%", "33"],
      ["blocked", "Outfitting Manager: Password required 33%", "33"],
      ["working", "Outfitting Manager: Building 33%", "33"],
      ["working", "Outfitting Manager: Publishing lock", undefined],
      ["done", "Outfitting Manager: Done", undefined],
    ]);
    expect(all[3]?.kind).toBe("auth");
    expect(all[4]?.kind).toBeUndefined();
    expect(all.every((record) => record.app === "outfitting-manager" && !record.id)).toBe(true);
    expect(all[1]?.msg).toBe("nix switch: Building");
    expect(all.at(-1)?.msg).toBe("nix switch: Done");
    // Each title precedes its record; the final record comes first and the title resets.
    expect(oscPayloads(chunks.join(""), "2")).toEqual([
      ...all.slice(0, -1).map((record) => record.title),
      "",
    ]);
    expect(chunks.at(-1)?.endsWith("\u001b\\\u001b]2;\u001b\\")).toBe(true);
    expect(chunks.join("")).not.toContain("state=clear");
    expect(chunks.join("")).not.toContain("\u0007");
  });

  it.each(["done", "idle", "error"] as const)(
    "%s finalization seals all callbacks and drops progress",
    (outcome) => {
      const { session, chunks, records } = capture();
      session.begin("apply");
      session.progress(2, 3);
      session.close(outcome);
      const before = [...chunks];
      session.begin("other");
      session.phase("Too late");
      session.progress(3, 3);
      session.blocked("auth", "Too late");
      session.alert("error");
      session.resume();
      session.cancel();
      session.summary("Too late", true);
      session.close();
      expect(chunks).toEqual(before);
      expect(records().at(-1)).toMatchObject({ state: outcome });
      expect(records().at(-1)?.progress).toBeUndefined();
    },
  );

  it("reports a view at rest as idle between commands and clears its records on quit", () => {
    const { session, chunks, records } = capture();
    session.begin("tui fonts");
    session.phase("Loading fonts");
    session.idle("Browsing fonts");
    session.idle("Browsing fonts");
    session.blocked("auth", "Password required");
    session.resume();
    session.phase("Running fonts install");
    session.idle("Browsing fonts");
    session.close();

    expect(records().map((record) => [record.state, record.title, record.msg])).toEqual([
      ["working", "Outfitting Manager: Working", "tui fonts: Working"],
      ["working", "Outfitting Manager: Loading fonts", "tui fonts: Loading fonts"],
      ["idle", "Outfitting Manager: Browsing fonts", "tui fonts: Browsing fonts"],
      ["blocked", "Outfitting Manager: Password required", "tui fonts: Password required"],
      ["idle", "Outfitting Manager: Browsing fonts", "tui fonts: Browsing fonts"],
      ["working", "Outfitting Manager: Running fonts install", "tui fonts: Running fonts install"],
      ["idle", "Outfitting Manager: Browsing fonts", "tui fonts: Browsing fonts"],
      ["clear", undefined, undefined],
    ]);
    expect(chunks.at(-1)).toBe("\u001b]7501;state=clear\u001b\\\u001b]2;\u001b\\");
  });

  it("closes at rest as an error or a cancel when either happened", () => {
    const failed = capture();
    failed.session.begin("tui fonts");
    failed.session.idle("Browsing fonts");
    failed.session.close("error");
    expect(failed.records().at(-1)).toMatchObject({ state: "error" });

    const quit = capture();
    quit.session.begin("tui fonts");
    quit.session.idle("Browsing fonts");
    quit.session.cancel();
    quit.session.close();
    expect(quit.records().at(-1)).toMatchObject({ state: "idle", msg: "tui fonts: Cancelled" });
  });

  it("keeps an error alert sticky until close and hands the title back", () => {
    const { session, chunks, records } = capture();
    session.begin("apply");
    session.alert("error");
    session.phase("Cleaning up");
    session.progress(1, 2);
    session.blocked("question", "Retry?");
    session.close();
    expect(records().map((record) => record.state)).toEqual(["working", "error", "error"]);
    expect(records().at(-1)).toMatchObject({ state: "error", title: "Outfitting Manager: Failed" });
    expect(chunks.at(-1)?.endsWith("\u001b]2;\u001b\\")).toBe(true);
  });

  it("reports a cancelled program as idle even after an error, and drops the summary", () => {
    const { session, records } = capture();
    session.begin("apply");
    session.summary("Half done", true);
    session.alert("error");
    session.cancel();
    session.close("error");
    expect(records().at(-1)).toMatchObject({
      state: "idle",
      title: "Outfitting Manager: Cancelled",
    });
    expect(records().at(-1)?.msg).toBe("apply: Cancelled");
  });

  it("keeps partial failures for close without publishing the summary early", () => {
    const { session, records } = capture();
    session.begin("apply");
    session.summary("One package failed", true);
    session.phase("Next");
    expect(records().at(-1)?.msg).toBe("apply: Next");
    session.close();
    expect(records().at(-1)).toMatchObject({
      state: "error",
      title: "Outfitting Manager: Completed with errors",
      msg: "One package failed",
    });
  });

  it.each([false, undefined])("non-TTY output (%s) stays entirely clean", (isTTY) => {
    const { session, chunks } = capture({ isTTY });
    session.begin("update");
    session.phase("Building");
    session.alert("password-required");
    session.alert("error");
    session.close();
    expect(chunks).toEqual([]);
  });

  it("disabled reporting retains only attention bells", () => {
    const { session, chunks } = capture({ disabled: true });
    session.begin("update");
    session.alert("password-required");
    session.resume();
    session.alert("error");
    session.close();
    expect(chunks).toEqual(["\u0007", "\u0007\u0007"]);
  });

  it("rings for an alert before begin when reporting is off, and reports nothing when it is on", () => {
    const off = capture({ disabled: true });
    off.session.alert("password-required");
    off.session.alert("error");
    expect(off.chunks).toEqual(["\u0007", "\u0007\u0007"]);

    // A session that never began stays silent: a usage error is not a failed run.
    const on = capture();
    on.session.alert("error");
    on.session.close("error");
    expect(on.chunks).toEqual([]);
  });

  it("suppresses duplicates, omits unknown totals and bounds percentages", () => {
    const { session, chunks, records } = capture();
    session.begin("apply");
    session.progress(0, 3);
    const before = [...chunks];
    session.progress(0, 3);
    expect(chunks).toEqual(before);
    session.progress(2, 3);
    session.progress(1, 0);
    session.progress(10, 3);
    session.progress(-1, 3);
    session.progress(1, Number.POSITIVE_INFINITY);
    expect(records().map((record) => record.progress)).toEqual([
      undefined,
      "0",
      "66",
      undefined,
      "100",
      "0",
      undefined,
    ]);
  });

  it("sanitizes controls, keeps separate byte limits for title and msg, and preserves UTF-8", () => {
    const { session, records } = capture();
    session.begin("update");
    session.phase("A\u0007B\u001bC\u0085D\u202eE\nF");
    expect(records().at(-1)?.title).toBe("Outfitting Manager: A B C D E F");
    session.phase("界".repeat(100));
    session.progress(1, 3);
    session.summary("界".repeat(800));
    session.close();
    const all = records();
    expect(all.at(-2)?.title).toBe("Outfitting Manager: " + "界".repeat(56) + " 33%");
    expect(all.at(-1)?.msg).toBe("界".repeat(682));
  });

  it("never lets terminal write failures escape", () => {
    const write = vi.fn<(chunk: string) => void>(() => {
      throw new Error("Terminal closed");
    });
    const session = createStatusSession({ app: "app", output: { isTTY: true, write } });
    expect(() => {
      session.begin("apply");
      session.phase("Building");
      session.alert("error");
      session.close();
    }).not.toThrow();
    // The first report, then the bell fallback once reporting turned itself off.
    expect(write).toHaveBeenCalledTimes(2);
  });

  it.each(["permission", "question", "auth"] as const)(
    "withInput reports %s only while waiting and resumes the previous percentage",
    async (kind) => {
      const { session, chunks, records } = capture();
      session.begin("apply");
      session.phase("Installing");
      session.progress(2, 3);
      const result = await Effect.runPromise(
        withInput(
          Effect.sync(() => {
            expect(records().at(-1)).toMatchObject({ state: "blocked", kind, progress: "66" });

            return "secret-answer";
          }),
          kind,
          "Input needed",
        ).pipe(Effect.provideService(ProgramStatus, session)),
      );
      expect(result).toBe("secret-answer");
      expect(records().at(-1)).toMatchObject({
        state: "working",
        title: "Outfitting Manager: Installing 66%",
      });
      expect(chunks.join("")).not.toContain("secret-answer");
    },
  );

  it("finishes idle after a prompt quit the caller caught", async () => {
    const { session, records } = capture();
    session.begin("config wizard");
    await Effect.runPromise(
      withInput(Effect.fail(new Terminal.QuitError())).pipe(
        Effect.catchTag("QuitError", () => Effect.void),
        Effect.provideService(ProgramStatus, session),
      ),
    );
    session.close();
    expect(records().at(-1)?.state).toBe("idle");
  });

  it("works with members passed around on their own", () => {
    const { session, records } = capture();
    const { begin, phase, blocked, resume, report, close } = session;
    begin("apply");
    phase("Building");
    blocked("question", "Retry?");
    resume();
    report({ phase: "Building", step: "curl", done: 1, total: 2 });
    close();
    expect(records().map((record) => record.title)).toEqual([
      "Outfitting Manager: Working",
      "Outfitting Manager: Building",
      "Outfitting Manager: Retry?",
      "Outfitting Manager: Building",
      "Outfitting Manager: curl 50%",
      "Outfitting Manager: Done",
    ]);
  });

  it("rings one password bell, two error bells, and nothing off a TTY", () => {
    const chunks: string[] = [];
    const output = { isTTY: true, write: (text: string) => chunks.push(text) };
    ringBell("password-required", output);
    ringBell("error", output);
    ringBell("error", { ...output, isTTY: false });
    expect(chunks).toEqual(["\u0007", "\u0007\u0007"]);
  });
});

describe("withProgramStatus", () => {
  const run = <A, E>(
    effect: Effect.Effect<A, E>,
    env: Record<string, string> = { TERM: "xterm-256color" },
  ) => {
    const chunks: string[] = [];
    const exit = Effect.runSync(
      Effect.exit(
        effect.pipe(
          withProgramStatus({
            app: "manifold",
            disableEnv: "MANIFOLD_PROGRAM_STATUS",
            output: { isTTY: true, write: (chunk) => chunks.push(chunk) },
          }),
          Effect.provideService(ConfigProvider.ConfigProvider, ConfigProvider.fromEnv({ env })),
        ),
      ),
    );

    return { exit, text: chunks.join("") };
  };

  it("provides the session and closes after the effect", () => {
    const { text } = run(
      Effect.flatMap(ProgramStatus, (status) => Effect.sync(() => status.phase("Checking"))),
    );
    expect(statusRecords(text).map((record) => [record.state, record.title])).toEqual([
      ["working", "manifold: Checking"],
      ["done", "manifold: Done"],
    ]);
  });

  it.each([[{ TERM: "dumb" }], [{ TERM: "xterm-256color", MANIFOLD_PROGRAM_STATUS: "0" }]])(
    "is off when configuration says so: %j",
    (env) => {
      const { text } = run(
        Effect.flatMap(ProgramStatus, (status) => Effect.sync(() => status.phase("Checking"))),
        env,
      );
      expect(text).toBe("");
    },
  );

  it("closes idle on an uncaught prompt quit and error on other failures", () => {
    const failAfterPhase = <E>(error: E) =>
      Effect.flatMap(ProgramStatus, (status) =>
        Effect.andThen(
          Effect.sync(() => status.phase("Asking")),
          Effect.fail(error),
        ),
      );

    expect(statusRecords(run(failAfterPhase(new Terminal.QuitError())).text).at(-1)?.state).toBe(
      "idle",
    );
    expect(statusRecords(run(failAfterPhase("boom")).text).at(-1)?.state).toBe("error");
  });

  it("dies on an app the protocol would refuse", () => {
    const chunks: string[] = [];
    const exit = Effect.runSyncExit(
      makeStatusSession({ app: "has space", output: { write: (chunk) => chunks.push(chunk) } }),
    );
    expect(exit._tag).toBe("Failure");
  });
});

/** The real entry point: synchronous stderr writes, signals and BunRuntime. */
const statusSource = (source: string) => `
  import { BunRuntime } from '@effect/platform-bun';
  import { Effect, Fiber } from 'effect';
  import { ProgramStatus, withProgramStatus } from './src/status.ts';
  Object.defineProperty(process.stderr, 'isTTY', {value:true});
  process.env.TERM = 'xterm-256color';
  delete process.env.MANIFOLD_PROGRAM_STATUS;
  const config = { app: 'manifold', disableEnv: 'MANIFOLD_PROGRAM_STATUS' };
  const withStatus = run => withProgramStatus(config)(Effect.flatMap(ProgramStatus, run));
  ${source}
`;

const cwd = new URL("..", import.meta.url).pathname;

const runStatus = (source: string) =>
  spawnSync("bun", ["-e", statusSource(source)], { cwd, encoding: "utf8", timeout: 10_000 });

const interruptAfter = async (source: string, ready: string) => {
  const child = spawn("bun", ["-e", statusSource(source)], {
    cwd,
    stdio: ["ignore", "pipe", "pipe"],
  });

  let stderr = "";
  let interrupted = false;

  child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
    stderr += chunk;

    if (!interrupted && stderr.includes(ready)) {
      interrupted = true;
      child.kill("SIGINT");
    }
  });

  try {
    await once(child, "close", { signal: AbortSignal.timeout(10_000) });
    expect(interrupted).toBe(true);
    expect(child.exitCode).toBe(130);

    return stderr;
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill("SIGKILL");
    }
  }
};

describe("program status through the process", () => {
  it("reports phase-local progress on stderr and preserves the command result", () => {
    const result = runStatus(`
      const value = await Effect.runPromise(withStatus(status => Effect.sync(() => {
        status.phase('Checking');
        status.progress(0,3);
        status.progress(1,3);
        status.progress(2,3);
        status.progress(3,3);
        status.phase('Finalizing');
        status.summary('2 matched; 1 ambiguous');
        return 42;
      })));
      process.stdout.write(String(value));
    `);

    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toBe("42");
    expect(oscPayloads(result.stderr, "2")).toEqual([
      "manifold: Checking",
      "manifold: Checking 0%",
      "manifold: Checking 33%",
      "manifold: Checking 66%",
      "manifold: Checking 100%",
      "manifold: Finalizing",
      "",
    ]);

    const records = statusRecords(result.stderr);
    expect(records.at(-2)?.progress).toBeUndefined();
    expect(records.at(-1)).toMatchObject({
      state: "done",
      app: "manifold",
      msg: "2 matched; 1 ambiguous",
    });
    expect(result.stderr.endsWith("\u001b\\\u001b]2;\u001b\\")).toBe(true);
  });

  it.each(["rows", "cleanup", "defect"])(
    "retains a %s failure without changing command exit behavior",
    (failure) => {
      const result = runStatus(`
        const operation = withStatus(status => Effect.sync(() => {
          status.phase('Checking');
          status.summary('1 matched; 1 error', ${failure === "rows"});
        }).pipe(${Match.value(failure).pipe(
          Match.when("cleanup", () => "Effect.ensuring(Effect.die('cleanup failed'))"),
          Match.when("defect", () => "Effect.andThen(Effect.die('original defect'))"),
          Match.orElse(() => "Effect.as(42)"),
        )}));
        const exit = await Effect.runPromise(Effect.exit(operation));
        if (exit._tag === 'Failure') {
          process.stdout.write(String(exit.cause));
          process.exitCode = 1;
        }
      `);

      expect(result.status).toBe(failure === "rows" ? 0 : 1);
      expect(result.stdout).toContain(
        Match.value(failure).pipe(
          Match.when("cleanup", () => "cleanup failed"),
          Match.when("defect", () => "original defect"),
          Match.orElse(() => ""),
        ),
      );
      expect(statusRecords(result.stderr).at(-1)).toMatchObject({ state: "error" });
      expect(result.stderr).not.toContain("state=done");
      expect(result.stderr).not.toContain("state=idle");
    },
  );

  it("disarms injected sequences and over-long summaries without losing the final status", () => {
    const result = runStatus(`
      await Effect.runPromise(withStatus(status => Effect.sync(() => {
        status.phase('Checking');
        status.phase('Invalid\\u001b]2;injected\\u0007');
        status.summary('x'.repeat(2049), true);
      })));
    `);

    expect(result.status, result.stderr).toBe(0);
    expect(oscPayloads(result.stderr, "2")).toContain("manifold: Invalid ]2;injected");
    expect(result.stderr).not.toContain("\u0007");
    expect(statusRecords(result.stderr).at(-1)).toMatchObject({
      state: "error",
      msg: "x".repeat(2048),
    });
  });

  it("keeps status write failures from affecting the operation", () => {
    const result = runStatus(`
      import { closeSync } from 'node:fs';
      closeSync(2);
      const value = await Effect.runPromise(withStatus(status => Effect.sync(() => {
        status.phase('Checking');
        status.progress(1,3);
        status.summary('Saved');
        return 42;
      })));
      process.stdout.write(String(value));
    `);

    expect(result.status).toBe(0);
    expect(result.stdout).toBe("42");
  });

  it("finalizes on an immediate SIGINT with BunRuntime", async () => {
    const stderr = await interruptAfter(
      `
      BunRuntime.runMain(withStatus(status => Effect.gen(function*() {
        status.phase('Loading registry');
        yield* Effect.never;
      })), {disableErrorReporting:true});
    `,
      "\u001b]7501;state=working:app=manifold:",
    );

    expect(oscPayloads(stderr, "2")).not.toContain("manifold: Cancelled");
    expect(stderr.match(/state=idle/g)).toHaveLength(1);
    expect(
      stderr.endsWith(
        `\u001b]7501;state=idle:app=manifold:title=${Buffer.from("manifold: Cancelled").toString("base64")}:msg=${Buffer.from("Cancelled").toString("base64")}\u001b\\\u001b]2;\u001b\\`,
      ),
    ).toBe(true);
  });

  it("ignores Promise callbacks after interruption", () => {
    const result = runStatus(`
      let release, ready;
      const started = new Promise(resolve => {ready=resolve});
      const pending = new Promise(resolve => {release=resolve});
      const fiber = Effect.runFork(withStatus(status => Effect.tryPromise({
        try: async () => {
          status.phase('Checking');
          ready();
          await pending;
          status.phase('Too late');
          status.progress(1,1);
          status.summary('Late error', true);
        },
        catch: error => error,
      })));
      await started;
      await Effect.runPromise(Fiber.interrupt(fiber));
      release();
      await pending;
    `);

    expect(result.status, result.stderr).toBe(0);
    expect(result.stderr).not.toContain("Too late");
    expect(result.stderr.match(/state=idle/g)).toHaveLength(1);
    expect(result.stderr).not.toContain("state=error");
    expect(result.stderr).not.toContain("progress=100");
  });
});
