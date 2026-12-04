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

  // marked lexes `\r\n` as one character, so its offsets fall short by one per line end.
  it("cuts a body with Windows line ends at the same blocks", () => {
    const source = "first\r\nline\r\n\r\nsecond\r\n\r\nthird\r\n";
    expect(slices(source)).toEqual(["first\r\nline", "second", "third"]);
  });
});

describe("insertedAt and withoutBlock", () => {
  // Four spaces of indent make the next block code; trimming them would make it a paragraph.
  const source = "intro\n\n    const a = 1;\n";

  it("leave the next block's indent alone", () => {
    const inserted = Blocks.insertedAt(source, 5);
    expect(inserted).toEqual({ before: "intro\n\n", text: "", after: "\n\n    const a = 1;\n" });
    expect(Blocks.withoutBlock(inserted)).toBe(source);
  });

  it("drop the blank lines an emptied last block left", () => {
    expect(Blocks.withoutBlock({ before: "intro\n\n", text: "", after: "\n  \n" })).toBe("intro");
  });
});

describe("moved", () => {
  it("moves only the block, leaving the text between blocks where it was", () => {
    const source = "one\n\n[x]: https://example.com\n\ntwo\n\n\nthree\n";
    // Splice `one` out at 0 and back in at 2: two, three, one.
    expect(Blocks.moved(source, 0, 2)).toBe("two\n\n[x]: https://example.com\n\nthree\n\n\none\n");
    expect(Blocks.moved(source, 2, 0)).toBe("three\n\n[x]: https://example.com\n\none\n\n\ntwo\n");
  });

  // A heading ends at its line, so one line end separates it from the text below. That line end
  // between `Text` and `Other` would make them one paragraph.
  it("puts a blank line between blocks a single line end can no longer separate", () => {
    const source = "# Title\nText\n\nOther";
    const next = Blocks.moved(source, 0, 2);
    expect(next).toBe("Text\n\nOther\n\n# Title");
    expect(slices(next)).toEqual(["Text", "Other", "# Title"]);
    // The heading and its text stay where they were, so the line end between them stays too.
    expect(Blocks.moved(`${source}\n\nLast`, 3, 2)).toBe("# Title\nText\n\nLast\n\nOther");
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

  it("leaves a block that is already that kind as it was written", () => {
    const none = { start: 0, end: 0 };
    for (const text of [
      "![cat](https://example.com/cat.png)",
      "# Top title",
      "1. one\n2. two",
      "- a\n  - nested",
      "```ts\nconst a = 1;\n```",
    ]) {
      const written = { before: "", text, after: "" };
      expect(Blocks.withKindAt(written, none, Blocks.kindOf(text))).toBe(written);
    }
  });

  it("keeps the indent of the lines after the selection", () => {
    const list = { before: "", text: "- a\n  - nested\n  - also", after: "" };
    // `a` alone becomes a heading; the two items under it stay level with each other.
    expect(Blocks.withKindAt(list, { start: 2, end: 3 }, "heading")).toEqual({
      before: "",
      text: "## a",
      after: "\n\n  - nested\n  - also",
    });
  });
});
