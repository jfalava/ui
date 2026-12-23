// Share cards (OG images) for any site, whatever framework renders its pages: 1200 × 630 JPEGs a
// build script or server route writes, laid out by Satori and rasterized by resvg. The page's
// section, title and description sit on white paper on the left; a 440px panel of blurred brand
// colours sits on the right, behind a sine edge, with the site's name. The panel is seeded from
// the page's address, so each page gets its own card and every build draws the same one: social
// sites cache a card when it is first shared.

import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

import tokens from "@jfalava/ui-brand/tokens.json" with { type: "json" };
import { Resvg } from "@resvg/resvg-js";
import satori from "satori";
import type { Font } from "satori";
import sharp from "sharp";

export { cardFile } from "./paths.ts";

const WIDTH = 1200;
const HEIGHT = 630;
/** Where the art panel starts; the paper's edge waves between here and 8px to the right. */
const PANEL = 760;
const LEFT = 72;
const COLUMN = 620;

const { light, dark } = tokens.color;
const FAMILY = tokens.font.sans.family;

// Blob colours, all brand tokens: its purples, its bronze, and the dark background for depth. Any
// can land behind the site's name, so none is as light as dark mode's primary or the action gold.
const PALETTE = [light.primary.hex, light.ring.hex, dark.accent.hex, dark.background.hex];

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

type Style = Record<string, string | number>;
/** An element Satori lays out: a plain `{ type, props }` object, so no JSX runtime is needed. */
interface CardNode {
  type: "div" | "img";
  props: {
    style: Style;
    children?: Children | undefined;
    src?: string;
    width?: number;
    height?: number;
  };
}
type Children = CardNode | (CardNode | undefined)[] | string;
const el = (style: Style, children?: Children): CardNode => ({
  type: "div",
  props: { style, children },
});

const TITLE = {
  fontFamily: FAMILY,
  fontWeight: 600,
  letterSpacing: "-0.05em",
  lineHeight: 0.95,
  textTransform: "uppercase",
  color: light.foreground.hex,
};
const TITLE_SIZES = [120, 108, 96, 84, 72, 64, 56, 48, 40];
const TITLE_LINES = 3;
const SECTION = {
  fontFamily: FAMILY,
  fontWeight: 400,
  fontSize: 20,
  letterSpacing: "0.04em",
  lineHeight: 1.2,
  textTransform: "uppercase",
  color: light["muted-foreground"].hex,
};
const DESCRIPTION = {
  fontFamily: FAMILY,
  fontWeight: 400,
  fontSize: 28,
  lineHeight: 1.35,
  color: light["muted-foreground"].hex,
};

/** A block of text `width` wide, cut with "…" after `lines` lines. */
const block = (style: Style, text: string, lines: number, width = COLUMN): CardNode =>
  el({ ...style, display: "block", width, whiteSpace: "normal", lineClamp: lines }, text);

// The cards' fonts draw no emoji, so every part of one comes out rather than as an empty box:
// the pictograph, a flag's regional indicators, a skin tone, a variation selector, a keycap's
// frame, a flag's tags, and the joiner after any of them. IBM Plex Sans does draw a few
// pictographs as text, and those stay: © ® ‼ ⁉ ™ ↔ ↕ ↖ ↗ ↘ ↙ ↩ ↪ ❌.
const EMOJI =
  /(?:(?![\u00A9\u00AE\u203C\u2049\u2122\u2194-\u2199\u21A9\u21AA\u274C])\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Emoji_Modifier}|[\uFE0E\uFE0F\u20E3\u{E0020}-\u{E007F}])\u200D?/gu;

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

/** Loads the fonts once and returns a function that draws a page's card as a JPEG. */
export async function createShareCards(
  site: ShareCardSite,
): Promise<(card: ShareCard) => Promise<Uint8Array<ArrayBuffer>>> {
  const require = createRequire(import.meta.url);
  const font = async (file: string, weight: 400 | 600): Promise<Font> => ({
    name: FAMILY,
    data: await readFile(require.resolve(`@jfalava/ui-brand/ttf/${file}`)),
    weight,
    style: "normal",
  });
  const fonts = await Promise.all([
    font("IBMPlexSans-Regular.ttf", 400),
    font("IBMPlexSans-SemiBold.ttf", 600),
  ]);
  const { host, pathname } = new URL(site.url);
  // A site mounted under a path, such as https://jfa.dev/docs, keeps it in the crumb.
  const root = pathname.replace(/\/+$/u, "");
  const place = `${host}${root}`;
  const byline = site.byline ?? "by JFA";

  /** Lays `node` out without drawing it and returns the size of the element holding `text`. */
  const measure = async (node: CardNode, text: string, width: number) => {
    let box = { width: 0, height: 0 };
    await satori(el({ display: "flex", width, fontFamily: FAMILY }, node), {
      width,
      fonts,
      embedFont: false,
      onNodeDetected: (detected) => {
        if (detected.textContent === text && detected.height >= box.height) {
          box = detected;
        }
      },
    });
    return box;
  };

  /** The largest title size that sets every word on one line and the title in TITLE_LINES. */
  const titleSize = async (title: string): Promise<number> => {
    // Width grows in step with the font size, so each word is measured once, at 100px. Satori
    // counts the space after a word when it wraps a line, so leave room for one.
    const words = await Promise.all(
      title
        .split(" ")
        .map((word) =>
          measure(
            el({ ...TITLE, fontSize: 100, whiteSpace: "nowrap", flexShrink: 0 }, word),
            word,
            WIDTH * 4,
          ),
        ),
    );
    const widest = Math.max(0, ...words.map((box) => box.width)) / 100;
    for (const size of TITLE_SIZES) {
      if (widest * size > COLUMN - 32) {
        continue;
      }
      const { height } = await measure(
        block({ ...TITLE, fontSize: size }, title, 99),
        title,
        COLUMN,
      );
      if (Math.round(height / (size * TITLE.lineHeight)) <= TITLE_LINES) {
        return size;
      }
    }
    return TITLE_SIZES.at(-1) ?? 40;
  };

  return async ({ path, title: pageTitle, section, description }) => {
    // The site's own card, under `home`: the root, such as /docs/ for https://jfa.dev/docs.
    const home = path.replace(/\/+$/u, "") === root ? site.home : undefined;
    const title = home === undefined ? pageTitle : site.name;
    // Satori breaks lines at hyphens, which would split command names such as
    // mangadex-to-anilist; non-breaking hyphens keep each word whole.
    const heading = title
      .replaceAll(EMOJI, "")
      .replaceAll(/\s+/gu, " ")
      .trim()
      .replaceAll("-", "\u2011");
    const crumb = [place, section].filter(Boolean).join(" / ");
    const art: CardNode = {
      type: "img",
      props: {
        // The SVG is ASCII, so btoa encodes it on any runtime.
        src: `data:image/svg+xml;base64,${btoa(background(`${host}${path}`))}`,
        width: WIDTH,
        height: HEIGHT,
        style: { position: "absolute", left: 0, top: 0 },
      },
    };
    const card = el(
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
            el({ display: "flex" }, block(SECTION, crumb, 1)),
            el(
              { display: "flex", flexGrow: 1, alignItems: "center" },
              block({ ...TITLE, fontSize: await titleSize(heading) }, heading, TITLE_LINES),
            ),
            description
              ? el({ display: "flex" }, block(DESCRIPTION, description.replaceAll(EMOJI, ""), 2))
              : undefined,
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
            el({ fontWeight: 600, color: dark.foreground.hex }, home ?? site.name),
            home !== undefined || byline === false
              ? undefined
              : el(
                  { fontWeight: 400, color: dark.foreground.hex, opacity: 0.8, marginLeft: 8 },
                  byline,
                ),
          ],
        ),
      ],
    );
    const svg = await satori(card, { width: WIDTH, height: HEIGHT, fonts });
    const { pixels, width, height } = new Resvg(svg, { font: { loadSystemFonts: false } }).render();
    // JPEG, because the grain makes a PNG of over 800 KB and WhatsApp asks for under 600 KB.
    // Full chroma keeps the wave edge between the paper and the panel clean.
    const jpeg = await sharp(pixels, { raw: { width, height, channels: 4 } })
      .jpeg({ quality: 90, chromaSubsampling: "4:4:4" })
      .toBuffer();
    return new Uint8Array(jpeg);
  };
}
