import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { createShareCards } from "../src/index.ts";

const draw = createShareCards({ url: "https://clanka.jfa.dev", name: "CLANKA" });
const page = { path: "/souls/traits/", title: "Traits and persona changes", section: "Souls" };

describe("createShareCards", () => {
  // WhatsApp asks for images under 600 KB, and may show a heavier one small or not at all.
  it("draws a 1200 × 630 JPEG of under 600 KB", async () => {
    const card = draw(page);
    const { format, width, height } = await sharp(card).metadata();
    expect([format, width, height]).toEqual(["jpeg", 1200, 630]);
    expect(card.byteLength).toBeLessThan(600_000);
  });

  // Social sites cache a card on first share, so a rebuild has to draw the same one.
  it("draws the same card for a page on every build, and another for another page", () => {
    const first = draw(page);
    expect(Buffer.compare(first, draw(page))).toBe(0);
    expect(Buffer.compare(first, draw({ ...page, path: "/souls/" }))).not.toBe(0);
  });

  // Social sites show the card, so the opt-in must not change any card it does not ask for.
  it("titles the site's own card with its name and signs it with home, only when home is set", () => {
    const page = (title: string) => ({ path: "/docs/", title });
    const part = createShareCards({ url: "https://jfa.dev/docs", name: "DOCS", home: "JFA.dev" });
    const standalone = createShareCards({ url: "https://jfa.dev/docs", name: "DOCS" });
    const root = part(page("DOCS by JFA"));
    const sub = part({ path: "/docs/keweke/", title: "KEWEKE" });
    const plain = standalone(page("DOCS by JFA"));
    expect(Buffer.compare(root, part(page("Anything else")))).toBe(0);
    expect(Buffer.compare(root, plain)).not.toBe(0);
    expect(Buffer.compare(sub, part({ path: "/docs/keweke/", title: "Anything else" }))).not.toBe(
      0,
    );
    expect(Buffer.compare(plain, standalone(page("Anything else")))).not.toBe(0);
  });

  // A part of an emoji left in the text is an empty box on the card.
  it("leaves out every part of an emoji, and keeps the signs its fonts draw", () => {
    const card = (text: string) => draw({ ...page, title: text, description: text });
    const same = (text: string, plain: string) => Buffer.compare(card(text), card(plain)) === 0;
    // A skin tone, a flag, a family joined with ZWJ, a flag made of tags and a heart with a selector.
    const emoji =
      "Ship\u{1F44D}\u{1F3FD} it\u{1F1EA}\u{1F1F8} to\u{1F468}\u200D\u{1F469}\u200D\u{1F467} all\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}\u2764\uFE0F";
    expect(same(emoji, "Ship it to all")).toBe(true);
    // A keycap and an emoji-styled sign fall back to the text they are built on.
    expect(same("Step 1\uFE0F\u20E3 \u00A9\uFE0F", "Step 1 \u00A9")).toBe(true);
    expect(same("Acme\u2122 \u2194 \u00A9 \u274C", "Acme")).toBe(false);
  });
});
