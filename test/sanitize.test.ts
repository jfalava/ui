import { describe, expect, it } from "vitest";

import { retainedOutput, terminalText, utf8Length } from "../src/cli/sanitize.ts";

describe("terminalText", () => {
  it("replaces C0, DEL, C1 and bidi overrides and collapses whitespace", () => {
    expect(terminalText("  A\u0007B\u001bC\u0085D\u202eE\nF\tG\u007fH\u2066I  ")).toBe(
      "A B C D E F G H I",
    );
  });

  it("cuts at a character boundary within the UTF-8 byte limit", () => {
    // 3-byte characters: 10 fit in 31 bytes, the eleventh would need 33.
    expect(terminalText("界".repeat(20), 31)).toBe("界".repeat(10));
    // A 4-byte emoji is dropped whole rather than split.
    expect(terminalText("ab😀", 5)).toBe("ab");
    expect(terminalText("ab😀", 6)).toBe("ab😀");
  });
});

describe("utf8Length", () => {
  it("counts every UTF-8 width the same as Buffer", () => {
    const text = "aé界😀\u0000\u07ff\u0800\uffff";
    expect(utf8Length(text)).toBe(Buffer.byteLength(text));
  });
});

describe("retainedOutput", () => {
  it("drops terminal commands from remote text and keeps colour, links and layout", () => {
    const styled = "\u001b[1;31mfailed\u001b[0m\n\tnext";
    const link = "\u001b]8;;https://example.test/a\u0007label\u001b]8;;\u0007";

    // Clear screen, window title, clipboard write, cursor up, carriage return, C1 CSI, bidi override.
    expect(
      retainedOutput(
        `${styled} ${link} Title\u001b[2J\u001b]0;pwned\u0007\u001b]52;c;eA==\u0007\u001b[3A\r\u009b2J\u202e\n`,
      ),
    ).toBe(`${styled} ${link} Title[2J]0;pwned]52;c;eA==[3A2J\n`);
  });
});
