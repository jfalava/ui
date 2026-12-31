import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import sharp from "sharp";
import { build } from "vite";
import type { Rolldown } from "vite";
import { describe, expect, it } from "vitest";

import { cardFile, createShareCards } from "../src/index.ts";
import { shareCards } from "../src/vite.ts";

const site = { url: "https://jfa.dev", name: "DOCS" };

const buildCards = async (options: { night?: boolean }) => {
  const root = mkdtempSync(join(tmpdir(), "ui-og-vite-"));
  writeFileSync(join(root, "index.html"), "<!doctype html><title>t</title>");
  const output = await build({
    root,
    base: "/docs/",
    logLevel: "silent",
    build: { write: false },
    plugins: [
      shareCards({
        site,
        ...options,
        pages: () => [
          { path: "/", title: "Docs" },
          { path: "/keweke/lists/", title: "Lists" },
        ],
      }),
    ],
  });
  return new Map(
    (Array.isArray(output) ? output : [output])
      .flatMap((result) => ("output" in result ? result.output : []))
      .filter((file): file is Rolldown.OutputAsset => file.type === "asset")
      .map((file) => [file.fileName, file.source]),
  );
};

describe("shareCards", () => {
  it("emits each page's card with the client assets, seeded from its public path", async () => {
    const assets = await buildCards({});
    // The same card the page would get drawn at its public path, /docs/keweke/lists/, on a site
    // at /docs.
    const draw = createShareCards({ ...site, url: "https://jfa.dev/docs/" });
    const expected = draw({ path: "/docs/keweke/lists/", title: "Lists" });
    expect([...assets.keys()].filter((name) => name.startsWith("og/")).toSorted()).toEqual([
      "og/index.jpg",
      "og/keweke/lists.jpg",
    ]);
    expect(Buffer.compare(Buffer.from(assets.get("og/keweke/lists.jpg") ?? ""), expected)).toBe(0);
  });

  it("adds the same scene on dark paper when Night is requested", async () => {
    const assets = await buildCards({ night: true });
    expect(assets.has("og/night/index.jpg")).toBe(true);
    const day = Buffer.from(assets.get("og/keweke/lists.jpg") ?? "");
    const dark = Buffer.from(assets.get(cardFile("/keweke/lists/", "night")) ?? "");
    const crop = (jpeg: Uint8Array, left: number) =>
      sharp(jpeg).extract({ left, top: 0, width: 400, height: 630 }).raw().toBuffer();
    expect(Buffer.compare(await crop(dark, 0), await crop(day, 0))).not.toBe(0);
    expect(Buffer.compare(await crop(dark, 800), await crop(day, 800))).toBe(0);
  });
});
