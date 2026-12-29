import type { Plugin } from "vite";

import { cardFile } from "../og/src/paths.ts";
import type { ShareCard } from "../og/src/index.ts";
import { cardSpecimens } from "./src/cards.ts";
import { pathOf, sectionGroups, sectionOfAddress, titleOf } from "./src/sections.ts";

/**
 * An HTML page for each section, so a shared link previews with the section's own title,
 * description and card: crawlers read the served HTML and never run the app. Every page is
 * index.html with its own tags in place of the `<!--page-->` comment.
 */

export const SITE_URL = "https://ui.jfa.dev";

const MARKER = "<!--page-->";

/** The Overview's share card, then each section's, under its sidebar group. */
export const sectionCards: ReadonlyArray<ShareCard> = [
  { path: pathOf(null), title: "Branding", description: cardSpecimens.site },
  ...sectionGroups.flatMap((group) =>
    group.items.map((item) => ({
      path: pathOf(item.id),
      title: item.label,
      section: group.label,
      description: item.description,
    })),
  ),
];

const escape = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

const headOf = ({ path, title, description = "" }: ShareCard) => {
  const section = sectionOfAddress({ pathname: path, hash: "" });
  const url = `${SITE_URL}${path}`;
  const properties = {
    "og:title": title,
    "og:description": description,
    "og:url": url,
    "og:image": `${SITE_URL}/${cardFile(path)}`,
    "og:image:width": "1200",
    "og:image:height": "630",
    "og:image:alt": `${title}: ${description}`,
  };
  return [
    `<title>${escape(titleOf(section))}</title>`,
    `<meta name="description" content="${escape(description)}" />`,
    `<link rel="canonical" href="${url}" />`,
    ...Object.entries(properties).map(
      ([property, content]) => `<meta property="${property}" content="${escape(content)}" />`,
    ),
  ].join("\n    ");
};

const notFoundHead = `<title>Branding</title>\n    <meta name="robots" content="noindex" />`;

export const sectionPages = (): Plugin => ({
  name: "ui-site:section-pages",
  // The dev server answers every path with index.html, so it fills the page in per request.
  transformIndexHtml: (html, { server, originalUrl = "/" }) => {
    if (server === undefined) {
      return html;
    }
    const path = pathOf(sectionOfAddress(new URL(originalUrl, SITE_URL)));
    const card = sectionCards.find((each) => each.path === path);
    return card === undefined ? html : html.replace(MARKER, () => headOf(card));
  },
  generateBundle: {
    // After Vite has written index.html with the build's scripts and styles.
    order: "post",
    handler(_options, bundle) {
      const index = bundle["index.html"];
      if (index?.type !== "asset" || !String(index.source).includes(MARKER)) {
        this.error(`index.html is missing from the build, or has no ${MARKER}`);
      }
      const html = String(index.source);
      const pageWith = (head: string) => html.replace(MARKER, () => head);
      for (const card of sectionCards) {
        if (card.path === "/") {
          index.source = pageWith(headOf(card));
        } else {
          this.emitFile({
            type: "asset",
            fileName: `${card.path.slice(1)}.html`,
            source: pageWith(headOf(card)),
          });
        }
      }
      // Served with a 404 status for any other path; the app opens on the Overview there.
      this.emitFile({ type: "asset", fileName: "404.html", source: pageWith(notFoundHead) });
    },
  },
});
