/** @effect-diagnostics asyncFunction:off */
/** @effect-diagnostics globalTimers:off */
/** @effect-diagnostics newPromise:off */
import { Terminal } from "@xterm/headless";
import { Effect, Fiber } from "effect";
import { describe, expect, it, vi } from "vitest";

import { createRun, makePhaseReporter, runTasks } from "../src/listr.ts";
import type { ReporterTask } from "../src/listr.ts";
import { Output, TerminalOutput } from "../src/output.ts";
import { createStatusSession, ProgramStatus } from "../src/status.ts";
import { makeUi } from "../src/style.ts";
import { required, statusRecords } from "./support/osc.ts";
import { TerminalStream } from "./support/terminal-stream.ts";

const tick = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 230);
  });

describe("hierarchical terminal output", () => {
  it.each([
    [34, false],
    [80, false],
    [140, false],
    [80, true],
  ] as const)(
    "replaces statuses at %i columns with cursor-line reflow=%s",
    async (columns, reflowCursorLine) => {
      vi.stubEnv("TERM", "xterm-256color");

      const terminal = new Terminal({
        cols: columns,
        rows: 24,
        scrollback: 100,
        allowProposedApi: true,
        reflowCursorLine,
      });

      let raw = "";
      const initialColumns: number = columns;

      const stream = new TerminalStream(initialColumns, (text) => {
        raw += text;
        terminal.write(text);
      });

      const read = async () => {
        await new Promise<void>((resolve) => {
          terminal.write("", resolve);
        });

        return Array.from({ length: terminal.buffer.active.length }, (_, index) =>
          required(
            terminal.buffer.active.getLine(index),
            `terminal line ${index}`,
          ).translateToString(true),
        ).filter(Boolean);
      };

      const reports: string[] = [];

      const stdout = vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
        reports.push(String(chunk));
        terminal.write(String(chunk).replaceAll("\n", "\r\n"));

        return true;
      });

      try {
        await createRun(
          [
            {
              title: "Disabled",
              enabled: false,
              task: () => {
                throw new Error("must not run");
              },
            },
            {
              title: "Search catalog",
              task: async (_ctx, task) => {
                const reporter = makePhaseReporter(task);
                reporter.item("35/104 日本語 · " + "Long title ".repeat(20));
                reporter.detail("/search/story/" + "long_url_".repeat(20));
                reporter.progress(34, 104);
                await tick();
                let lines = await read();
                expect(lines.filter((line) => line.includes("Search catalog"))).toHaveLength(1);
                expect(lines[1]).toMatch(/^ {4}󰌗 35\/104/);
                expect(lines[2]).toMatch(/^ {8}󰒓 \/search/);
                expect(terminal.buffer.active.baseY).toBe(0);

                for (let index = 0; index < 200; index++) {
                  reporter.detail(`Old status ${index}`);
                }

                reporter.detail("PAUSED · solve in Chrome · Enter retries");
                await tick();
                lines = await read();
                expect(lines.filter((line) => line.includes("Search catalog"))).toHaveLength(1);
                expect(lines.some((line) => line.includes("PAUSED"))).toBe(true);
                expect(lines.join("\n")).not.toContain("Old status");
                expect(terminal.buffer.active.baseY).toBe(0);

                reporter.detail("Retrying request");
                await tick();
                lines = await read();
                expect(lines.join("\n")).not.toContain("PAUSED");
                expect(lines.filter((line) => line.includes("Search catalog"))).toHaveLength(1);

                reporter.note("SELECTION sample-entry");
                reporter.progress(40, 104);
                await tick();
                lines = await read();
                expect(lines.filter((line) => line.includes("SELECTION"))).toHaveLength(1);
                expect(lines.filter((line) => line.includes("Search catalog"))).toHaveLength(1);

                // oxlint-disable vitest/no-conditional-expect -- the expectations depend on this case's parameters; splitting the table is a test rewrite.
                if (columns === 80) {
                  // At 35 columns, these wide graphemes need three rows, not ceil(70/35).
                  reporter.item("界".repeat(32));
                  reporter.detail("Retrying request");
                  await tick();

                  for (const width of [35, 140, 34, 80]) {
                    terminal.resize(width, 24);
                    stream.columns = width;
                    const before = await read();
                    const cursor = terminal.buffer.active.cursorY;
                    stream.emit("resize");
                    await tick();
                    lines = await read();
                    expect(
                      lines.filter((line) => line.includes("SELECTION")),
                      `${width} cursor=${cursor} before=${before.join("\n")} after=${lines.join("\n")}`,
                    ).toHaveLength(1);
                    expect(lines.filter((line) => line.includes("Search catalog"))).toHaveLength(1);
                    expect(lines.filter((line) => line.startsWith("    󰌗"))).toHaveLength(1);
                    expect(lines.filter((line) => line.startsWith("        󰒓"))).toHaveLength(1);
                    expect(terminal.buffer.active.baseY).toBe(0);
                  }
                }
                // oxlint-enable vitest/no-conditional-expect
              },
            },
            {
              title: "Push entries",
              task: (_ctx, task) =>
                task.newListr([
                  {
                    title: "Read markers",
                    task: async (_ctx, child) => {
                      makePhaseReporter(child).detail("GET /read");
                      await tick();
                      const lines = await read();
                      expect(lines.some((line) => /^ {4}󰌗 Read markers/.test(line))).toBe(true);
                      expect(lines.some((line) => /^ {8}󰒓 GET/.test(line))).toBe(true);
                      expect(lines.join("\n")).not.toContain("Search catalog");
                    },
                  },
                ]),
            },
          ],
          { stream },
        ).run();
        expect((await read()).join("\n")).toContain("SELECTION");
        expect((await read()).join("\n")).not.toContain("Push entries");
        expect(reports.join("").match(/SELECTION/g)).toHaveLength(1);
        expect(raw).toContain("\u001b[?25h");
        expect(raw).toContain("\u001b[?7h");
      } finally {
        stdout.mockRestore();
        vi.unstubAllEnvs();
        terminal.dispose();
        stream.destroy();
      }
    },
  );

  it("keeps reports on stdout, announces phases once and reports status when redirected", async () => {
    let progress = "";
    let status = "";
    const reports: string[] = [];
    const stream = new TerminalStream(80, (text) => (progress += text), false);
    const session = createStatusSession({
      app: "manifold",
      output: { isTTY: true, write: (chunk) => (status += chunk) },
    });
    const stdout = vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      reports.push(String(chunk));

      return true;
    });

    try {
      await Effect.runPromise(
        runTasks(
          [
            {
              title: "Search MangaNato",
              task: (_ctx, task) => {
                const reporter = makePhaseReporter(task);

                for (let index = 0; index < 4; index++) {
                  reporter.detail(`Searching catalog · update ${index}`);
                  reporter.progress(index + 1, 4);
                }

                reporter.note("SELECTION sample-entry");
              },
            },
            { title: "Push entries", task: () => undefined },
          ],
          { stream },
        ).pipe(
          Effect.provideService(ProgramStatus, session),
          Effect.provideService(Output, new TerminalOutput()),
        ),
      );
    } finally {
      stdout.mockRestore();
      stream.destroy();
    }

    expect(reports.join("")).toContain("SELECTION sample-entry");
    expect(progress.match(/Search MangaNato/g)).toHaveLength(1);
    expect(progress).toContain("Push entries");
    expect(progress).not.toContain("\u001b");
    expect(progress).not.toContain("Searching catalog");
    expect(statusRecords(status).map((record) => [record.title, record.progress])).toEqual([
      ["manifold: Search MangaNato", undefined],
      ["manifold: Search MangaNato 25%", "25"],
      ["manifold: Search MangaNato 50%", "50"],
      ["manifold: Search MangaNato 75%", "75"],
      ["manifold: Search MangaNato 100%", "100"],
      ["manifold: Push entries", undefined],
      // The run hands back the phase from before it.
      ["manifold: Working", undefined],
    ]);
  });

  it("stops at the task in flight when interrupted: no later task starts or reports", async () => {
    let progress = "";
    let status = "";
    const ran: string[] = [];
    const stream = new TerminalStream(80, (text) => (progress += text), false);
    const session = createStatusSession({
      app: "manifold",
      output: { isTTY: true, write: (chunk) => (status += chunk) },
    });
    const started = Promise.withResolvers<void>();
    const finish = Promise.withResolvers<void>();

    const fiber = Effect.runFork(
      runTasks(
        [
          {
            title: "Search MangaNato",
            task: async () => {
              ran.push("search");
              started.resolve();
              await finish.promise;
            },
          },
          { title: "Push entries", task: () => void ran.push("push") },
        ],
        { stream },
      ).pipe(
        Effect.provideService(ProgramStatus, session),
        Effect.provideService(Output, new TerminalOutput()),
      ),
    );

    await started.promise;
    await Effect.runPromise(Fiber.interrupt(fiber));
    const interrupted = statusRecords(status).map((record) => record.title);
    // The search cannot be stopped from outside; it ends on its own.
    finish.resolve();
    await tick();
    stream.destroy();

    expect(ran).toEqual(["search"]);
    expect(progress).not.toContain("Push entries");
    // The run handed the phase back when it was interrupted, and says nothing after.
    expect(interrupted).toEqual(["manifold: Search MangaNato", "manifold: Working"]);
    expect(statusRecords(status).map((record) => record.title)).toEqual(interrupted);
  });

  it("keeps notes from a subtask run that sets its own renderer options", async () => {
    const reports: string[] = [];
    const stream = new TerminalStream(80, () => undefined, false);
    const stdout = vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      reports.push(String(chunk));

      return true;
    });

    try {
      await createRun(
        [
          {
            title: "Push entries",
            task: (_ctx, task) =>
              // listr2 merges subtask options shallowly, so these replace the run's renderer options.
              task.newListr(
                [
                  {
                    title: "Read markers",
                    task: (_ctx, child) => makePhaseReporter(child).note("MARKERS 3 read"),
                  },
                ],
                { rendererOptions: {} },
              ),
          },
        ],
        { stream },
      ).run();
    } finally {
      stdout.mockRestore();
      stream.destroy();
    }

    expect(reports.join("")).toContain("MARKERS 3 read");
  });

  it("falls back to plain task output under another renderer", () => {
    const task: ReporterTask = { output: undefined };
    const reporter = makePhaseReporter(task);
    reporter.problem("Lookup failed");
    expect(task.output).toBe(makeUi().error("Lookup failed"));
  });
});
