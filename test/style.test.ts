import { ConfigProvider, Effect } from "effect";
import stringWidth from "string-width";
import { describe, expect, it } from "vitest";

import { barLine } from "../src/cli/progress.ts";
import { glyphSetConfig, glyphSets, makeUi } from "../src/cli/style.ts";

describe("ui", () => {
  it("indents status lines and aligns multiline details under the text", () => {
    const output = makeUi({ color: false }).warning(
      "Warning: apt could not refresh\r\nSome index files were ignored.\r\n",
    );

    expect(output).toBe("  󰀪 Warning: apt could not refresh\n    Some index files were ignored.");
  });

  it("draws ASCII glyphs without colour for agent-read output", () => {
    const ui = makeUi({ glyphs: "ascii", color: false });

    expect([ui.success("Saved"), ui.error("Failed"), ui.info("a\nb")]).toEqual([
      "+ Saved",
      "  x Failed",
      "  i a\n    b",
    ]);
  });

  it("keeps every status glyph one cell wide so continuation lines align", () => {
    for (const glyphs of Object.values(glyphSets)) {
      for (const key of [
        "success",
        "failure",
        "info",
        "note",
        "warning",
        "error",
        "activity",
        "item",
        "detail",
      ] as const) {
        expect(stringWidth(glyphs[key]), glyphs[key]).toBe(1);
      }
    }
  });

  it("writes machine-memory's failure headline and hint", () => {
    const ui = makeUi({ glyphs: "ascii", color: false });

    expect([ui.failed("remote setup failed"), ui.hint("Pass --url.")]).toEqual([
      "x remote setup failed",
      "  Hint  Pass --url.",
    ]);
  });

  it("colours only when asked", () => {
    expect(makeUi({ color: true }).key("k")).toBe("\u001b[36mk\u001b[39m");
    expect(makeUi({ color: false }).key("k")).toBe("k");
  });

  it("reads a glyph set name from configuration and rejects unknown names", async () => {
    const read = (value: string) =>
      Effect.runPromise(
        glyphSetConfig("APP_GLYPHS").pipe(
          Effect.provideService(
            ConfigProvider.ConfigProvider,
            ConfigProvider.fromEnv({ env: { APP_GLYPHS: value } }),
          ),
        ),
      );

    expect(await read("ascii")).toBe("ascii");
    // oxlint-disable-next-line vitest/require-to-throw-message -- the case is that the value is refused.
    await expect(read("emoji")).rejects.toThrow();
  });
});

describe("barLine", () => {
  it("draws the bar, counts, elapsed and remaining time with the chosen glyphs", () => {
    const ui = makeUi({ glyphs: "ascii", color: false });

    expect(
      barLine({ done: 2, total: 6, counts: [["matched", 1]], startedAt: 0, now: 4000 }, ui),
    ).toBe("[##----] 2/6 · 33% matched=1 · elapsed=4s · eta=8s");
    expect(barLine({ done: 6, total: 6, startedAt: 0, now: 61_000 }, ui)).toBe(
      "[######] 6/6 · 100% · elapsed=1m01s",
    );
  });
});
