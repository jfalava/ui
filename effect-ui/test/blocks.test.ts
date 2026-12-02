import { describe, expect, it } from "vitest";

import * as Blocks from "../src/blocks.ts";

const slices = (source: string) =>
  Blocks.blockRanges(source).map(({ start, end }) => source.slice(start, end));

describe("blockRanges", () => {
  it("keeps a loose list and a fence with blank lines as one block each, and skips definitions", () => {
    const source =
      "# Title\n\n- a\n\n- b\n\n```\none\n\ntwo\n```\n\n[x]: https://example.com\n\nlast";
    expect(slices(source)).toEqual(["# Title", "- a\n\n- b", "```\none\n\ntwo\n```", "last"]);
  });
});

describe("moved", () => {
  it("moves only the block, leaving the text between blocks where it was", () => {
    const source = "one\n\n[x]: https://example.com\n\ntwo\n\n\nthree\n";
    // Splice `one` out at 0 and back in at 2: two, three, one.
    expect(Blocks.moved(source, 0, 2)).toBe("two\n\n[x]: https://example.com\n\nthree\n\n\none\n");
    expect(Blocks.moved(source, 2, 0)).toBe("three\n\n[x]: https://example.com\n\none\n\n\ntwo\n");
  });
});

describe("withKindAt", () => {
  const block = { before: "intro\n\n", text: "first\nsecond\nthird", after: "\n\nend" };

  it("splits off the lines a selection touches and converts only those", () => {
    // From inside `second` to inside `third`.
    const next = Blocks.withKindAt(block, { start: 8, end: 15 }, "list");
    expect(next).toEqual({
      before: "intro\n\nfirst\n\n",
      text: "- second\n- third",
      after: "\n\nend",
    });
    expect(Blocks.joined(next)).toBe("intro\n\nfirst\n\n- second\n- third\n\nend");
  });

  it("converts the whole block without a selection, and keeps a triple-clicked line alone", () => {
    expect(Blocks.withKindAt(block, { start: 3, end: 3 }, "quote").text).toBe(
      "> first\n> second\n> third",
    );
    // A triple-click on `first` selects through the newline after it.
    expect(Blocks.withKindAt(block, { start: 0, end: 6 }, "heading")).toEqual({
      before: "intro\n\n",
      text: "## first",
      after: "\n\nsecond\nthird\n\nend",
    });
  });
});
