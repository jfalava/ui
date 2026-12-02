import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { build } from "vite";
import type { Rolldown } from "vite";
import { describe, expect, it } from "vitest";

import { createShareCards } from "../src/index.ts";
import { shareCards } from "../src/vite.ts";

const site = { url: "https://jfa.dev", name: "DOCS" };

describe("shareCards", () => {
  it("emits each page's card with the client assets, seeded from its public path", async () => {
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
          pages: () => [
            { path: "/", title: "Docs" },
            { path: "/keweke/lists/", title: "Lists" },
          ],
        }),
      ],
    });
    const assets = new Map(
      (Array.isArray(output) ? output : [output])
        .flatMap((result) => ("output" in result ? result.output : []))
        .filter((file): file is Rolldown.OutputAsset => file.type === "asset")
        .map((file) => [file.fileName, file.source]),
    );

    // The same card the page would get drawn at its public path, /docs/keweke/lists/, on a site
    // at /docs.
    const draw = await createShareCards({ ...site, url: "https://jfa.dev/docs/" });
    const expected = await draw({ path: "/docs/keweke/lists/", title: "Lists" });
    expect([...assets.keys()].filter((name) => name.startsWith("og/")).toSorted()).toEqual([
      "og/index.png",
      "og/keweke/lists.png",
    ]);
    expect(Buffer.compare(Buffer.from(assets.get("og/keweke/lists.png") ?? ""), expected)).toBe(0);
  });
});
