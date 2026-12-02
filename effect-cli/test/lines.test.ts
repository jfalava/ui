/**
 * The status lines against test/fixtures/lines.json, which clap/tests/parity.rs reads too, so
 * makeUi and jfalava-ui-clap's style::Ui write the same lines.
 */
import { describe, expect, it } from "vitest";

import { glyphSetNames, makeUi } from "../src/style.ts";
import fixture from "./fixtures/lines.json" with { type: "json" };

const methods = [
  "success",
  "info",
  "note",
  "warning",
  "error",
  "failed",
  "hint",
  "key",
  "hash",
  "muted",
  "heading",
] as const;

type Run = readonly [text: string, styles: readonly string[]];

/** The SGR codes picocolors writes, by what they turn on, and the ones that turn them off. */
const ON = new Map([
  ["1", "bold"],
  ["2", "dim"],
  ["31", "red"],
  ["32", "green"],
  ["33", "yellow"],
  ["34", "blue"],
  ["36", "cyan"],
]);
const OFF = new Map([
  ["0", [...ON.values()]],
  ["22", ["bold", "dim"]],
  ["39", ["red", "green", "yellow", "blue", "cyan"]],
]);

/** `text` as runs of text and the sorted styles on them, adjacent equal runs merged. */
const runs = (text: string): Run[] => {
  const result: [string, string[]][] = [];
  const active = new Set<string>();

  // oxlint-disable-next-line no-control-regex -- SGR sequences are what this reads.
  for (const part of text.split(/(\u001b\[[0-9;]*m)/)) {
    // oxlint-disable-next-line no-control-regex -- As above.
    const sgr = /^\u001b\[([0-9;]*)m$/.exec(part);

    if (sgr) {
      for (const code of (sgr[1] ?? "").split(";")) {
        for (const style of OFF.get(code) ?? []) {
          active.delete(style);
        }

        const style = ON.get(code);

        if (style !== undefined) {
          active.add(style);
        }
      }
    } else if (part !== "") {
      const styles = [...active].toSorted();
      const last = result.at(-1);

      if (last !== undefined && last[1].join() === styles.join()) {
        last[0] += part;
      } else {
        result.push([part, styles]);
      }
    }
  }

  return result;
};

describe("lines.json", () => {
  // A case without colour compares the whole string; one with colour, the runs.
  it.for(fixture.cases)("$set $method, colour $color: $input", (testCase) => {
    const glyphs = glyphSetNames.find((set) => set === testCase.set);
    const method = methods.find((known) => known === testCase.method);

    if (glyphs === undefined || method === undefined) {
      throw new Error(`lines.json names no such set or method: ${testCase.set} ${testCase.method}`);
    }

    const written = makeUi({ glyphs, color: testCase.color })[method](testCase.input);

    expect(testCase.color ? runs(written) : written).toEqual(
      testCase.color ? testCase.runs : testCase.runs.map(([text]) => text).join(""),
    );
  });
});
