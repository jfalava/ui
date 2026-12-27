// What a site and its pages put on their cards. index.ts and worker.ts load the template that draws them.

import type { Draw } from "@jfalava/og";

export interface ShareCardSite {
  /** The site's address, such as `https://clanka.jfa.dev` or `https://jfa.dev/docs`. */
  url: string | URL;
  /** The site's name in the art panel, such as `CLANKA`. */
  name: string;
  /** Set after the name, lighter; `false` leaves the name alone. Default `"by JFA"`. */
  byline?: string | false | undefined;
  /**
   * For a site that is one part of a larger one, such as an app on jfa.dev: the site's own card,
   * at its root path, is titled with `name`, whatever its `title` says, and its panel shows
   * `home`, such as `JFA.dev`, alone. Unset, the root's card is drawn like any page's.
   */
  home?: string | undefined;
}

export interface ShareCard {
  /** The page's path on the site, such as `/souls/traits/`; it seeds the art. */
  path: string;
  title: string;
  /** The page's parent section, printed after the host. */
  section?: string | undefined;
  description?: string | undefined;
}

/**
 * A title in capitals. The card breaks lines at hyphens, which would split command names such as
 * mangadex-to-anilist; non-breaking hyphens keep each word whole.
 */
const heading = (title: string): string =>
  title.replaceAll(/\s+/gu, " ").replaceAll("-", "\u2011").toUpperCase();

/** `createShareCards` for a loaded template. */
export const shareCardsWith =
  (draw: Draw) =>
  (site: ShareCardSite): ((card: ShareCard) => Uint8Array<ArrayBuffer>) => {
    const { host, pathname } = new URL(site.url);
    // A site mounted under a path, such as https://jfa.dev/docs, keeps it in the crumb.
    const root = pathname.replace(/\/+$/u, "");
    return ({ path, title, section, description = "" }) => {
      // The site's own card, under `home`: the root, such as /docs/ for https://jfa.dev/docs.
      const home = path.replace(/\/+$/u, "") === root ? site.home : undefined;
      return draw(
        {
          place: [`${host}${root}`, section].filter(Boolean).join(" / ").toUpperCase(),
          title: heading(home === undefined ? title : site.name),
          description,
          name: home ?? site.name,
          byline: home !== undefined || site.byline === false ? "" : (site.byline ?? "by JFA"),
        },
        `${host}${path}`,
      );
    };
  };
