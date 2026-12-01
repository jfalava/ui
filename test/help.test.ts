// oxlint-disable no-console -- Effect CLI prints help with console.log; these tests capture it.
import { BunServices } from "@effect/platform-bun";
import { Effect } from "effect";
import { Argument, Command, Flag } from "effect/cli";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { commandHelpLayer } from "../src/cli/help.ts";

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => undefined);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => vi.restoreAllMocks());

const handler = vi.fn<() => Effect.Effect<void>>(() => Effect.void);

const update = Command.make(
  "update",
  { target: Argument.String("target"), profile: Flag.String("profile") },
  handler,
).pipe(Command.withDescription("Update the selected target."), Command.withAlias("u"));
const build = Command.make("build", {}, handler).pipe(
  Command.withDescription("Build the target\nwithout activating it."),
  Command.withShortDescription("Build only.\nDo not activate."),
);
const hidden = Command.make("internal", {}, handler).pipe(Command.unlisted);
const family = Command.make("nix").pipe(Command.withSubcommands([update, build, hidden]));
const other = Command.make("other").pipe(
  Command.withSubcommands([
    Command.make("update", {}, handler).pipe(Command.withDescription("Update another manager.")),
  ]),
);
const root = Command.make("tool").pipe(
  Command.withSubcommands([Command.make("nested").pipe(Command.withSubcommands([family, other]))]),
);

const run = async (args: string[]) => {
  vi.mocked(console.log).mockClear();
  await Effect.runPromiseExit(
    Command.runWith(root, { version: "1.0.0" })(args).pipe(
      Effect.provide([commandHelpLayer(root, { colors: false }), BunServices.layer]),
    ),
  );

  return vi.mocked(console.log).mock.calls.flat().join("\n");
};

const related = (output: string) =>
  output
    .split("RELATED COMMANDS\n")[1]
    ?.trim()
    .split("\n")
    .map((line) => line.trim().split(/\s{2,}/));

test("leaf help lists its siblings, preserves parsing and isolates same-named commands", async () => {
  const nixHelp = await run(["nested", "nix", "u", "-h"]);
  expect(nixHelp).toContain("Update the selected target.");
  expect(nixHelp).toContain("--profile string");
  expect(related(nixHelp)).toEqual([
    ["nested nix update", "Update the selected target."],
    ["nested nix build", "Build only. Do not activate."],
  ]);
  expect(nixHelp).not.toContain("internal");
  expect(nixHelp).not.toContain("another manager");

  expect(related(await run(["nested", "other", "update", "--help"]))).toEqual([
    ["nested other update", "Update another manager."],
  ]);

  // A branch's own help lists subcommands the built-in way, without a related section.
  expect(await run(["nested", "nix", "--help"])).not.toContain("RELATED COMMANDS");
  expect(handler).not.toHaveBeenCalled();

  await run(["nested", "nix", "u", "a-target", "--profile", "workstation"]);
  expect(handler).toHaveBeenCalledExactlyOnceWith({ target: "a-target", profile: "workstation" }, [
    "tool",
    "nested",
    "nix",
    "update",
  ]);
});
