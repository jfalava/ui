import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { createShareCards } from "../src/index.ts";

const draw = await createShareCards({ url: "https://clanka.jfa.dev", name: "CLANKA" });
const page = { path: "/souls/traits/", title: "Traits and persona changes", section: "Souls" };

describe("createShareCards", () => {
  // WhatsApp asks for images under 600 KB, and may show a heavier one small or not at all.
  it("draws a 1200 × 630 JPEG of under 600 KB", async () => {
    const card = await draw(page);
    const { format, width, height } = await sharp(card).metadata();
    expect([format, width, height]).toEqual(["jpeg", 1200, 630]);
    expect(card.byteLength).toBeLessThan(600_000);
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

  // Social sites show the card, so the opt-in must not change any card it does not ask for.
  it("titles the site's own card with its name and signs it with home, only when home is set", async () => {
    const page = (title: string) => ({ path: "/docs/", title });
    const [part, standalone] = await Promise.all([
      createShareCards({ url: "https://jfa.dev/docs", name: "DOCS", home: "JFA.dev" }),
      createShareCards({ url: "https://jfa.dev/docs", name: "DOCS" }),
    ]);
    const [root, retitled, sub, subRetitled, plain, plainRetitled] = await Promise.all([
      part(page("DOCS by JFA")),
      part(page("Anything else")),
      part({ path: "/docs/keweke/", title: "KEWEKE" }),
      part({ path: "/docs/keweke/", title: "Anything else" }),
      standalone(page("DOCS by JFA")),
      standalone(page("Anything else")),
    ]);
    expect(Buffer.compare(root, retitled)).toBe(0);
    expect(Buffer.compare(root, plain)).not.toBe(0);
    expect(Buffer.compare(sub, subRetitled)).not.toBe(0);
    expect(Buffer.compare(plain, plainRetitled)).not.toBe(0);
  });

  // A part of an emoji left in the text is an empty box on the card.
  it("leaves out every part of an emoji, and keeps the signs its fonts draw", async () => {
    const card = (text: string) => draw({ ...page, title: text, description: text });
    const same = async (text: string, plain: string) => {
      const [drawn, expected] = await Promise.all([card(text), card(plain)]);
      return Buffer.compare(drawn, expected) === 0;
    };
    // A skin tone, a flag, a family joined with ZWJ, a flag made of tags and a heart with a selector.
    const emoji =
      "Ship\u{1F44D}\u{1F3FD} it\u{1F1EA}\u{1F1F8} to\u{1F468}\u200D\u{1F469}\u200D\u{1F467} all\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}\u2764\uFE0F";
    expect(await same(emoji, "Ship it to all")).toBe(true);
    // A keycap and an emoji-styled sign fall back to the text they are built on.
    expect(await same("Step 1\uFE0F\u20E3 \u00A9\uFE0F", "Step 1 \u00A9")).toBe(true);
    expect(await same("Acme\u2122 \u2194 \u00A9 \u274C", "Acme")).toBe(false);
  });
});
