import { ConfigProvider, Effect } from "effect";
import { describe, expect, it } from "vitest";

import { chunkText, hyperlink, hyperlinksEnabled } from "../src/cli/hyperlink.ts";
import { retainedOutput } from "../src/cli/sanitize.ts";

describe("hyperlink", () => {
  it("writes an OSC 8 link that retained output keeps", () => {
    const link = hyperlink("https://example.test/a?b=c", "label");

    expect(link).toBe("\u001b]8;;https://example.test/a?b=c\u0007label\u001b]8;;\u0007");
    expect(retainedOutput(link)).toBe(link);
  });

  it("falls back to the label when disabled, empty or unsafe", () => {
    expect(hyperlink("https://example.test", "label", false)).toBe("label");
    expect(hyperlink("", "label")).toBe("label");
    expect(hyperlink("https://x.test\u0007\u001b]0;pwned", "label")).toBe("label");
  });

  it.each([
    [true, { TERM: "xterm-256color" }, true],
    [false, { TERM: "xterm-256color" }, false],
    [true, { TERM: "dumb" }, false],
    [true, { TERM: "xterm-256color", NO_COLOR: "1" }, false],
    // NO_COLOR applies only when set to a non-empty value.
    [true, { TERM: "xterm-256color", NO_COLOR: "" }, true],
  ])("is enabled for isTTY=%s and %j: %s", async (isTTY, env, expected) => {
    expect(
      await Effect.runPromise(
        hyperlinksEnabled({ isTTY }).pipe(
          Effect.provideService(ConfigProvider.ConfigProvider, ConfigProvider.fromEnv({ env })),
        ),
      ),
    ).toBe(expected);
  });
});

describe("chunkText", () => {
  it("returns a single empty chunk for empty input", () => {
    expect(chunkText("", 40)).toEqual([""]);
  });

  it("splits long URLs so each chunk fits and they rejoin exactly", () => {
    const url =
      "https://anilist.co/api/v2/oauth/authorize?client_id=49218&redirect_uri=http%3A%2F%2F127.0.0.1%3A8767%2Fcallback&response_type=code&state=7b536466-4338-4cb7-9c72-83edb45d420c";
    const chunks = chunkText(url, 40);

    expect(chunks.every((chunk) => chunk.length <= 40)).toBe(true);
    expect(chunks.join("")).toBe(url);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunkText("abcdefghijkl", 2)).toEqual(["abcdefgh", "ijkl"]);
  });
});
