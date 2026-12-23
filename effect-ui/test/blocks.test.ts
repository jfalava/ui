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

describe("a blank open block", () => {
  // Four spaces of indent make the next block code; trimming them would make it a paragraph.
  const source = "intro\n\n\n    const a = 1;\n";

  it("is not in the document until it has text, which one blank line sets apart", () => {
    const blank = Blocks.insertedAt(source, 5);
    expect(Blocks.joined(blank)).toBe(source);
    const spaced = Blocks.withText(blank, "  ");
    expect([spaced.text, Blocks.joined(spaced)]).toEqual(["  ", source]);
    const typed = Blocks.withText(spaced, "new");
    expect(typed).toEqual({ before: "intro\n\n", text: "new", after: "\n\n    const a = 1;\n" });
    expect(Blocks.joined(Blocks.withText(typed, ""))).toBe("intro\n\n    const a = 1;\n");
  });

  it("can be a heading or an image with nothing in it, new or already in the document", () => {
    for (const text of ["## ", "###", "![](https://)", "![]()"]) {
      expect(Blocks.joined(Blocks.withText(Blocks.insertedAt(source, 5), text))).toBe(source);
      const written = `one\n\n${text.trim()}\n\ntwo`;
      const open = Blocks.open(written, { start: 5, end: 5 + text.trim().length });
      expect([open.text, Blocks.joined(open)]).toEqual([text.trim(), "one\n\ntwo"]);
      expect(Blocks.joined(Blocks.withText(open, "new"))).toBe("one\n\nnew\n\ntwo");
    }
    for (const text of [
      "## a",
      "#tag",
      "![alt](https://)",
      "![](https://a.test/b.png)",
      "- ",
      "> ",
    ]) {
      expect(Blocks.joined(Blocks.withText(Blocks.insertedAt("", 0), text))).toBe(text);
    }
  });

  it("takes its blank lines along when the last block is emptied", () => {
    const last = { before: "intro\n\n", text: "x", after: "\n  \n" };
    expect(Blocks.joined(Blocks.withText(last, ""))).toBe("intro");
  });

  it("moves, and lets others past it, without a trace in the document", () => {
    const document = "# Title\nintro\n\n\nend\n";
    const blank = Blocks.insertedAt(document, 7);
    const last = Blocks.movedAround(blank, 1, 3);
    expect(Blocks.joined(last)).toBe(document);
    expect(Blocks.placeOf(last)).toEqual({ index: 3, count: 4 });
    // "intro" steps over it: the blocks around it keep their order.
    const over = Blocks.movedAround(blank, 2, 1);
    expect(Blocks.joined(over)).toBe(document);
    expect(Blocks.placeOf(over)).toEqual({ index: 2, count: 4 });
    const past = Blocks.movedAround(blank, 3, 0);
    expect(Blocks.joined(past)).toBe("end\n\n# Title\n\n\nintro\n");
    expect(Blocks.placeOf(past)).toEqual({ index: 2, count: 4 });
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

describe("movedAround", () => {
  const block = { before: "# Title\nintro\n\n", text: "open\n\nstill open", after: "\n\nend\n" };

  it("moves the open block as one, whatever is typed in it, and keeps it open", () => {
    const up = Blocks.movedAround(block, 2, 1);
    expect(up).toEqual({
      before: "# Title\n\n",
      text: block.text,
      after: "\n\nintro\n\nend\n",
    });
    expect(Blocks.placeOf(up)).toEqual({ index: 1, count: 4 });
    expect(Blocks.movedAround(block, 2, 3)).toEqual({
      before: "# Title\nintro\n\nend\n\n",
      text: block.text,
      after: "\n",
    });
  });

  it("moves another block past the open one", () => {
    expect(Blocks.movedAround(block, 3, 0)).toEqual({
      before: "end\n\n# Title\n\nintro\n\n",
      text: block.text,
      after: "\n",
    });
  });
});

describe("templates", () => {
  it("are the kind they are named after, with no words to keep in another kind", () => {
    for (const kind of Blocks.BlockKind.literals) {
      expect(Blocks.kindOf(Blocks.templates[kind])).toBe(kind);
      expect(Blocks.asKind(Blocks.templates[kind], "text")).toBe("");
    }
  });
});

describe("withMark", () => {
  /** Applies a mark to the text between `[` and `]`, and shows the new selection the same way. */
  const mark = (written: string, kind: Blocks.Mark) => {
    const start = written.indexOf("[");
    const end = written.indexOf("]") - 1;
    const { text, selection } = Blocks.withMark(
      written.replace("[", "").replace("]", ""),
      { start, end },
      kind,
    );
    return `${text.slice(0, selection.start)}[${text.slice(selection.start, selection.end)}]${text.slice(selection.end)}`;
  };

  it("marks the word at the caret, and unmarks it the second time", () => {
    expect(mark("two ba[]gs", "bold")).toBe("two **[bags]**");
    expect(mark("two **ba[]gs**", "bold")).toBe("two [bags]");
    expect(mark("two  [] bags", "italic")).toBe("two  *[]* bags");
  });

  it("tells bold from italic in the same words", () => {
    expect(mark("**[bags]**", "italic")).toBe("***[bags]***");
    expect(mark("***[bags]***", "bold")).toBe("*[bags]*");
    expect(mark("***[bags]***", "italic")).toBe("**[bags]**");
  });

  it("leaves out the space a double-click takes, and takes in stars that were selected", () => {
    expect(mark("two [bags ]of", "bold")).toBe("two **[bags]** of");
    expect(mark("two [**bags**] of", "bold")).toBe("two [bags] of");
    expect(mark("[a **b** c]", "bold")).toBe("**[a b c]**");
  });

  it("marks each selected line's words, not its list marker", () => {
    expect(mark("- [one\n  2. two\n\n> thr]ee", "bold")).toBe(
      "- **[one**\n  2. **two**\n\n> **thr]**ee",
    );
    expect(mark("- **[one**\n- two]", "bold")).toBe("- **[one**\n- **two]**");
    expect(mark("- **[one**\n- **two]**", "bold")).toBe("- [one\n- two]");
  });

  it("makes a link and selects its address", () => {
    expect(mark("see [the docs ]now", "link")).toBe("see [the docs]([https://]) now");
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
