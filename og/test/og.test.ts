import { describe, expect, it } from "vitest";

import { createShareCards } from "../src/index.ts";

const draw = await createShareCards({ url: "https://clanka.jfa.dev", name: "CLANKA" });
const page = { path: "/souls/traits/", title: "Traits and persona changes", section: "Souls" };

describe("createShareCards", () => {
  it("draws a 1200 × 630 PNG", async () => {
    const png = await draw(page);
    const header = new DataView(png.buffer, png.byteOffset);
    // IHDR's width and height follow the 8-byte signature and the chunk's length and type.
    expect([header.getUint32(16), header.getUint32(20)]).toEqual([1200, 630]);
  });

  // Social sites cache a card on first share, so a rebuild has to draw the same one.
  it("draws the same card for a page on every build, and another for another page", async () => {
    const [first, again, other] = await Promise.all([
      draw(page),
      draw(page),
      draw({ ...page, path: "/souls/" }),
    ]);
    expect(Buffer.compare(first, again)).toBe(0);
    expect(Buffer.compare(first, other)).not.toBe(0);
  });
});
