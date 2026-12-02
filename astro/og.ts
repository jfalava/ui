// Share cards for Nimbus docs sites: 1200 × 630 PNGs drawn at build time with Nimbus's card
// renderer (Satori and resvg). The page's section, title and description sit on white paper on
// the left; a 440px panel of blurred brand colours sits on the right, behind a sine edge, with the
// site's name. The panel is seeded from the page's address, so each page gets its own card and
// every build draws the same one: social sites cache a card when it is first shared.

import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

import { createCardRenderer } from "@cloudflare/nimbus-docs/og";
import type { CardNode, CardTypography } from "@cloudflare/nimbus-docs/og";
import tokens from "@jfalava/ui-brand/tokens.json" with { type: "json" };

const WIDTH = 1200;
const HEIGHT = 630;
/** Where the art panel starts; the paper's edge waves between here and 8px to the right. */
const PANEL = 760;
const LEFT = 72;
const COLUMN = 620;

const { light, dark } = tokens.color;
const FAMILY = tokens.font.sans.family;

// Blob colours, all brand tokens. The dark background among them gives the mesh its depth.
const PALETTE = [
  light.primary.hex,
  dark.primary.hex,
  light["chart-4"].hex,
  light["chart-3"].hex,
  dark.background.hex,
];

/** FNV-1a over the seed, then mulberry32: the same seed gives the same numbers on any runtime. */
const random = (seed: string): (() => number) => {
  let hash = 2_166_136_261;
  for (const char of seed) {
    hash = Math.imul(hash ^ char.charCodeAt(0), 16_777_619);
  }
  let state = hash >>> 0;
  return () => {
    state = (state + 0x6d_2b_79_f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
};

const grain = (id: string, width: number, opacity: number) =>
  `<filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><rect width="${width}" height="${HEIGHT}" filter="url(#${id})" opacity="${opacity}"/>`;

const mesh = (seed: string) => {
  const next = random(seed);
  const width = WIDTH - PANEL;
  const reach = Math.max(width, HEIGHT);
  let blobs = "";
  for (let index = 0; index < 5; index++) {
    const fill = PALETTE[Math.floor(next() * PALETTE.length)];
    const cx = (next() * width).toFixed(0);
    const cy = (next() * HEIGHT).toFixed(0);
    const r = ((0.25 + next() * 0.35) * reach).toFixed(0);
    const opacity = (0.55 + next() * 0.4).toFixed(2);
    blobs += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" opacity="${opacity}"/>`;
  }
  // The blur's region is in pixels and reaches past the panel, so blobs outside it still soften
  // the edges. resvg 2.6 panics on a percentage region around this group.
  const margin = 200;
  return `<svg x="${PANEL}" width="${width}" height="${HEIGHT}" viewBox="0 0 ${width} ${HEIGHT}"><rect width="${width}" height="${HEIGHT}" fill="${dark.background.hex}"/><filter id="blur" filterUnits="userSpaceOnUse" x="${-margin}" y="${-margin}" width="${width + 2 * margin}" height="${HEIGHT + 2 * margin}"><feGaussianBlur stdDeviation="${(reach * 0.09).toFixed(0)}"/></filter><g filter="url(#blur)">${blobs}</g>${grain("art-grain", width, 0.13)}</svg>`;
};

// One continuous sine edge, 40 whole periods down the card, between PANEL and PANEL + 8, so a
// trough never shows a straight cut.
let edge = "M0 0";
for (let y = 0; y <= HEIGHT; y++) {
  const x = PANEL + 4 + 4 * Math.sin((y / HEIGHT) * 40 * 2 * Math.PI);
  edge += ` L${x.toFixed(2)} ${y}`;
}
const paper = `${edge} L0 ${HEIGHT} Z`;

const background = (seed: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">${mesh(seed)}<clipPath id="paper"><path d="${paper}"/></clipPath><path d="${paper}" fill="${light.background.hex}"/><g clip-path="url(#paper)">${grain("paper-grain", PANEL + 8, 0.07)}</g></svg>`;

const TITLE: CardTypography = {
  fontFamily: FAMILY,
  fontWeight: 600,
  letterSpacing: "-0.05em",
  lineHeight: 0.95,
  textTransform: "uppercase",
  color: light.foreground.hex,
};
const TITLE_SIZES = [120, 108, 96, 84, 72, 64, 56, 48, 40];
const SECTION: CardTypography = {
  fontFamily: FAMILY,
  fontWeight: 400,
  letterSpacing: "0.04em",
  lineHeight: 1.2,
  textTransform: "uppercase",
  color: light["muted-foreground"].hex,
};
const DESCRIPTION: CardTypography = {
  fontFamily: FAMILY,
  fontWeight: 400,
  lineHeight: 1.35,
  color: light["muted-foreground"].hex,
};

type Style = Record<string, string | number>;
const el = (style: Style, children?: CardNode | (CardNode | undefined)[] | string): CardNode => ({
  type: "div",
  props: { style, children },
});

export interface ShareCardSite {
  /** The site's address, such as `https://clanka.jfa.dev`. */
  url: string | URL;
  /** The site's name in the art panel, followed by "by JFA", such as `CLANKA`. */
  name: string;
}

export interface ShareCard {
  /** The page's path on the site, such as `/souls/traits/`; it seeds the art. */
  path: string;
  title: string;
  /** The page's parent section, printed after the host. */
  section?: string | undefined;
  description?: string | undefined;
}

/** Loads the fonts once and returns a function that draws a page's card as a PNG. */
export async function createShareCards(
  site: ShareCardSite,
): Promise<(card: ShareCard) => Promise<Uint8Array<ArrayBuffer>>> {
  // Resolved from this file, which a site's build bundles, so it finds the site's ui-brand.
  const require = createRequire(import.meta.url);
  const font = (file: string) => pathToFileURL(require.resolve(`@jfalava/ui-brand/ttf/${file}`));
  const renderer = await createCardRenderer({
    width: WIDTH,
    height: HEIGHT,
    fonts: [
      { name: FAMILY, source: font("IBMPlexSans-Regular.ttf"), weight: 400 },
      { name: FAMILY, source: font("IBMPlexSans-SemiBold.ttf"), weight: 600 },
    ],
    emoji: "strip",
  });
  const host = new URL(site.url).host;

  return async ({ path, title, section, description }) => {
    const crumb = [host, section].filter(Boolean).join(" / ");
    // Satori breaks lines at hyphens, which splits command names such as mangadex-to-anilist.
    // Non-breaking hyphens keep each space-separated token whole, and the title takes only sizes
    // at which the widest token fits on one line.
    const tokens = title.trim().split(/\s+/u);
    const widest = await Promise.all(
      tokens.map((token) =>
        renderer.fit(token.replaceAll("-", "\u2011"), {
          // Satori counts the space after a word when it wraps a line, so leave room for one.
          width: COLUMN - 32,
          sizes: TITLE_SIZES,
          lines: 1,
          style: TITLE,
        }),
      ),
    );
    const largest = Math.min(...widest.map((fitted) => fitted.size));
    const sizes = TITLE_SIZES.filter((size) => size <= largest);
    const [label, heading, summary] = await Promise.all([
      renderer.fit(crumb, { width: COLUMN, sizes: [20], lines: 1, style: SECTION }),
      renderer.fit(tokens.join(" ").replaceAll("-", "\u2011"), {
        width: COLUMN,
        sizes: sizes.length > 0 ? sizes : TITLE_SIZES.slice(-1),
        lines: 3,
        style: TITLE,
      }),
      description
        ? renderer.fit(description, { width: COLUMN, sizes: [28], lines: 2, style: DESCRIPTION })
        : undefined,
    ]);
    const art: CardNode = {
      type: "img",
      props: {
        src: `data:image/svg+xml;base64,${Buffer.from(background(`${host}${path}`)).toString("base64")}`,
        width: WIDTH,
        height: HEIGHT,
        style: { position: "absolute", left: 0, top: 0 },
      },
    };
    return renderer.png(
      el(
        { width: WIDTH, height: HEIGHT, display: "flex", position: "relative", fontFamily: FAMILY },
        [
          art,
          el(
            {
              position: "absolute",
              left: LEFT,
              top: 64,
              bottom: 60,
              width: COLUMN,
              display: "flex",
              flexDirection: "column",
              gap: 28,
            },
            [
              el({ display: "flex" }, label.node),
              el({ display: "flex", flexGrow: 1, alignItems: "center" }, heading.node),
              summary && el({ display: "flex" }, summary.node),
            ],
          ),
          el(
            {
              position: "absolute",
              left: PANEL + 48,
              bottom: 56,
              display: "flex",
              fontSize: 30,
              letterSpacing: "-0.02em",
            },
            [
              el({ fontWeight: 600, color: dark.foreground.hex }, site.name),
              el({ fontWeight: 400, color: "rgb(250 250 250 / 0.7)", marginLeft: 8 }, "by JFA"),
            ],
          ),
        ],
      ),
    );
  };
}
