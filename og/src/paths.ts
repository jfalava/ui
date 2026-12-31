// Card paths, with no dependencies, so an app's routes can point at their cards without bundling
// the renderer.

/**
 * Where a page's card is written, relative to the site's root: `og/<path>.jpg`, with `index` for
 * `/`. Night cards live under `og/night/`. Point the page's `og:image` at the same file.
 */
export const cardFile = (path: string, style: "day" | "night" = "day"): string =>
  `og/${style === "night" ? "night/" : ""}${path.replaceAll(/^\/+|\/+$/gu, "") || "index"}.jpg`;
