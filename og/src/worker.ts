// The entry for Cloudflare Workers, where Wrangler turns the template into an ArrayBuffer. It loads
// while the Worker starts, which doesn't count towards the CPU time of a request.

import { loadTemplate } from "@jfalava/og";

import { shareCardsWith } from "./cards.ts";
import template from "./card.bin";

export type { ShareCard, ShareCardSite } from "./cards.ts";
export { cardFile } from "./paths.ts";

/** Returns a function that draws a page's card as a JPEG. */
export const createShareCards = shareCardsWith(loadTemplate(template));
