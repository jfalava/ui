// A Vite plugin that draws a site's share cards during `vite build` and emits them with the
// client's assets, at `<base>og/<path>.png`, so the host serves them as static files. Which pages
// exist is the site's business: it passes them in, so the plugin works with any router or content
// source. Cards are drawn only in builds; the dev server serves none.

import type { Plugin } from "vite";

import { createShareCards } from "./index.ts";
import { cardFile } from "./paths.ts";
import type { ShareCard, ShareCardSite } from "./index.ts";

export interface ShareCardsOptions {
  /** The site; its `url` is the origin, and the plugin adds Vite's `base`. */
  site: ShareCardSite;
  /**
   * Every page that gets a card. Paths are relative to Vite's `base`, as the app's router sees
   * them, such as `/` or `/souls/traits/`; the card's art is seeded from the public path, base
   * included.
   */
  pages: () => ShareCard[] | Promise<ShareCard[]>;
}

export function shareCards({ site, pages }: ShareCardsOptions): Plugin {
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
      const [draw, list] = await Promise.all([
        createShareCards({ ...site, url: new URL(base, site.url) }),
        pages(),
      ]);
      for (const page of list) {
        this.emitFile({
          type: "asset",
          fileName: cardFile(page.path),
          source: await draw({ ...page, path: `${base}${page.path.replace(/^\/+/u, "")}` }),
        });
      }
    },
  };
}
