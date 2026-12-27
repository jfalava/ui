// Share cards (OG images) for any site, whatever framework renders its pages: 1200 × 630 JPEGs a
// build script or server route writes. @jfalava/og draws them in WebAssembly; everything that makes
// them jfalava's is in card.bin, which scripts/card.ts bakes from ui-brand. This entry is for Node
// and Bun, and worker.ts is the one Cloudflare Workers get.

import { readFileSync } from "node:fs";

import { loadTemplate } from "@jfalava/og";

import { shareCardsWith } from "./cards.ts";

export type { ShareCard, ShareCardSite } from "./cards.ts";
export { cardFile } from "./paths.ts";

/** Returns a function that draws a page's card as a JPEG. */
export const createShareCards = shareCardsWith(
  loadTemplate(readFileSync(new URL("card.bin", import.meta.url))),
);
