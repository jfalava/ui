import stringWidth from "string-width";
import { describe, expect, it } from "vitest";

import { makeUi } from "../src/cli/style.ts";
import { compact, renderKeyValues, renderTable, wrapText } from "../src/cli/table.ts";

const ascii = makeUi({ glyphs: "ascii", color: false });

describe("renderTable", () => {
  it("draws ASCII borders, compacts cells and wraps within the column", () => {
    expect(
      renderTable(
        ["ID", "TAGS"],
        [
          [1, ["cli", "ui"]],
          [2, "a  long\ntag list"],
        ],
        { ui: ascii, widths: [2, 8] },
      ),
    ).toEqual([
      "  +----+----------+",
      "  | ID | TAGS     |",
      "  |----|----------|",
      "  | 1  | cli, ui  |",
      "  |----|----------|",
      "  | 2  | a long   |",
      "  |    | tag list |",
      "  +----+----------+",
    ]);
  });

  it("uses box drawing outside ASCII and fits the requested width", () => {
    const lines = renderTable(["A", "B", "C"], [["x".repeat(200), "y", null]], {
      ui: makeUi({ glyphs: "unicode", color: false }),
      maxWidth: 60,
    });

    expect(lines[0]?.startsWith("  ┌")).toBe(true);
    expect(lines.every((line) => stringWidth(line) <= 62)).toBe(true);
    expect(lines.join("\n")).toContain("—");
  });

  it("says so when there are no rows", () => {
    expect(renderTable(["A"], [], { ui: ascii })).toEqual(["  No results."]);
  });
});

describe("cells", () => {
  it("compacts objects, empties and long text with the glyph set", () => {
    expect(compact({ a: 1, b: [true, null] }, 64, ascii)).toBe("a=1, b=true, -");
    expect(compact([], 64, ascii)).toBe("-");
    expect(compact("abcdefghij", 6, ascii)).toBe("abc...");
    expect(compact("abcdefghij", 6, makeUi({ color: false }))).toBe("abcde…");
  });

  it("aligns key-value labels and skips nested values", () => {
    expect(
      renderKeyValues({ memory_type: "fact", id: 7, tags: ["x"], refs: { a: 1 } }, ascii),
    ).toEqual(["  Memory Type  fact", "  Id           7"]);
  });

  it("wraps words and keeps a long word whole", () => {
    expect(wrapText("one two  three supercalifragilistic", 9)).toEqual([
      "one two",
      "three",
      "supercalifragilistic",
    ]);
  });
});
