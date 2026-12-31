// A Vite plugin that draws a site's share cards during `vite build` and emits them with the
// client's assets, at `<base>og/<path>.jpg`, so the host serves them as static files. Which pages
// exist is the site's business: it passes them in, so the plugin works with any router or content
// source. Cards are drawn only in builds; the dev server serves none.

import { readFileSync } from "node:fs";

import { loadTemplate } from "@jfalava/og";
import type { Plugin } from "vite";

import { shareCardsWith } from "./cards.ts";
import { createShareCards } from "./index.ts";
import { cardFile } from "./paths.ts";
import type { ShareCard, ShareCardSite } from "./index.ts";

export interface ShareCardsOptions {
  /** The site; its `url` is the origin, and the plugin adds Vite's `base`. */
  site: ShareCardSite;
  /** Also draw Atlas Night in `og/night/`. Reserve that directory for these files. */
  night?: boolean;
  /**
   * Every page that gets a card. Paths are relative to Vite's `base`, as the app's router sees
   * them, such as `/` or `/souls/traits/`; the card's art is seeded from the public path, base
   * included.
   */
  pages: () => ShareCard[] | Promise<ShareCard[]>;
}

export function shareCards({ site, pages, night }: ShareCardsOptions): Plugin {
  let base = "/";
  return {
    name: "jfalava:share-cards",
    apply: "build",
    // Only the browser build ships static assets; a server build would draw them again.
    applyToEnvironment: (environment) => environment.name === "client",
    configResolved(config) {
      base = config.base.startsWith("/") ? config.base : "/";
    },
    async generateBundle() {
      // The site lives at its origin plus Vite's base, such as https://jfa.dev/docs/.
      const publicSite = { ...site, url: new URL(base, site.url) };
      const draw = createShareCards(publicSite);
      const drawNight = night
        ? shareCardsWith(loadTemplate(readFileSync(new URL("night.bin", import.meta.url))))(
            publicSite,
          )
        : undefined;
      for (const page of await pages()) {
        const card = { ...page, path: `${base}${page.path.replace(/^\/+/u, "")}` };
        this.emitFile({
          type: "asset",
          fileName: cardFile(page.path),
          source: draw(card),
        });
        if (drawNight) {
          this.emitFile({
            type: "asset",
            fileName: cardFile(page.path, "night"),
            source: drawNight(card),
          });
        }
      }
    },
  };
}
