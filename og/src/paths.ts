// Card paths, with no dependencies, so an app's routes can point at their cards without bundling
// the renderer.

/**
 * Where a page's card is written, relative to the site's root: `og/<path>.png`, with `index` for
 * `/`. Point the page's `og:image` at the same file.
 */
export const cardFile = (path: string): string =>
  `og/${path.replaceAll(/^\/+|\/+$/gu, "") || "index"}.png`;
