import { Kbd } from "@jfalava/ui-effect-ui/hotkeys";
import tokens from "@jfalava/ui-brand/tokens.json" with { type: "json" };
import type { Html } from "effect/ui/html";

import { section, specimen } from "./parts.ts";
import type { OpenSection } from "./parts.ts";

/** The brand's own sections: its type, colours and layout, all from @jfalava/ui-brand. */

const families = [
  {
    className: "font-sans text-lg font-semibold tracking-tight",
    family: tokens.font.sans.family,
    use: "UI, body, and page titles.",
  },
  {
    className: "font-serif text-lg font-semibold tracking-tighter uppercase",
    family: tokens.font.serif.family,
    use: "Titles the user can edit.",
  },
  {
    className: "font-mono text-lg font-semibold",
    family: tokens.font.mono.family,
    use: "Key caps, class names, token names.",
  },
];

const roles = [
  ["type-page-title", "Page title", "type-page-title · 36px → 60px at sm"],
  ["type-section-title", "Section title", "type-section-title · 24px → 30px at sm"],
] as const;

export const typographySection = <M>(h: Html.H<M>, open: OpenSection<M>) =>
  section(h, {
    open,
    id: "typography",
    title: "Typography",
    description:
      "IBM Plex Sans for UI, Zilla Slab for titles people edit and Google Sans Code for keys and tokens, served from @jfalava/ui-brand, which also ships IBM Plex Sans as TTF for card renderers.",
    content: [
      specimen(
        h,
        "Families",
        h.div
          .class("grid max-w-3xl gap-6 sm:grid-cols-3")
          .children(
            families.map(({ className, family, use }) =>
              h.div
                .key(family)
                .class("space-y-1")
                .children(
                  h.p.class(className).children(family),
                  h.p.class("text-sm text-muted-foreground").children(use),
                ),
            ),
          ),
      ),
      specimen(
        h,
        "Roles",
        h.div
          .class("reading-measure space-y-4")
          .children(
            ...roles.flatMap(([className, text, meta]) => [
              h.p.class(className).children(text),
              h.p.class("type-meta").children(meta),
            ]),
            h.p.class("type-page-title font-serif").children("Weekend groceries"),
            h.p.class("type-meta").children("A title someone edits: font-serif on type-page-title"),
            h.p
              .class("type-body")
              .children(
                "Reading text uses type-body: 16px with a 1.625 line height and a reading-measure limit of 65ch.",
              ),
            h.p.class("type-ui").children("Standard UI labels use type-ui: 14px."),
            h.p.class("type-compact").children("Dense desktop controls use type-compact: 12px."),
            h.p
              .class("type-meta")
              .children("Supporting metadata uses type-meta: 12px in muted-foreground."),
            Kbd(h, ["⌘", "⇧", "U"]),
            h.p
              .class("type-meta font-mono")
              .children(
                `text-label ${tokens.text.label} · text-kbd ${tokens.text.kbd} · text-kbd-xs ${tokens.text["kbd-xs"]}`,
              ),
          ),
      ),
    ],
  });

/** Dark surfaces that stay dark in both modes, for artwork and editor chrome. */
const fixedSurfaces = [
  { name: "stage", use: "Landing hero" },
  { name: "rail", use: "OpenGraph tool rail" },
  { name: "rail-border", use: "Rail edge" },
  { name: "rail-swatch", use: "Rail swatch hint" },
  { name: "rail-foreground", use: "Rail icons and captions" },
];

const fixed = new Set(fixedSurfaces.map((surface) => surface.name));
const dark = new Map(Object.entries(tokens.color.dark));

/** Every colour token, in tokens.json's order, with its light and dark hex. */
const colorTokens = Object.entries(tokens.color.light)
  .filter(([name]) => !fixed.has(name))
  .map(([name, light]) => ({
    name,
    light: light.hex,
    dark: dark.get(name)?.hex ?? light.hex,
  }));

const swatch = <M>(h: Html.H<M>, name: string) =>
  h.span
    .attrs({ "aria-hidden": "true", style: `background: var(--jfa-${name})` })
    .class("size-8 shrink-0 rounded-md border border-border");

const pairings = [
  ["action", "bg-action text-action-foreground"],
  ["primary", "bg-primary text-primary-foreground"],
  ["secondary", "bg-secondary text-secondary-foreground"],
  ["muted", "bg-muted text-muted-foreground"],
  ["accent", "bg-accent text-accent-foreground"],
  ["destructive", "bg-destructive text-destructive-foreground"],
  ["success", "bg-success text-success-foreground"],
  ["warning", "border border-warning/40 bg-warning/10 text-warning"],
] as const;

export const colorsSection = <M>(h: Html.H<M>, open: OpenSection<M>) =>
  section(h, {
    open,
    id: "colors",
    title: "Colors",
    description:
      "Hybrid pairs neutral text and dividers with warm navigation, gold actions and purple selections. Each --jfa-* token from @jfalava/ui-brand lists its light and dark values from tokens.json. Switch modes in the sidebar to compare them.",
    content: [
      specimen(
        h,
        "Tokens",
        h.ul
          .class(
            "grid w-full grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4",
          )
          .children(
            colorTokens.map((token) =>
              h.li
                .key(token.name)
                .class("flex items-center gap-3")
                .children(
                  swatch(h, token.name),
                  h.span
                    .class("flex min-w-0 flex-col")
                    .children(
                      h.span.class("font-mono text-xs break-words").children(token.name),
                      h.span
                        .class("type-meta font-mono")
                        .children(`${token.light} · ${token.dark}`),
                    ),
                ),
            ),
          ),
      ),
      specimen(
        h,
        "Pairings",
        h.div
          .class("flex flex-wrap gap-2")
          .children(
            pairings.map(([name, className]) =>
              h.span.key(name).class(`rounded-md px-3 py-1.5 text-sm ${className}`).children(name),
            ),
          ),
      ),
      specimen(
        h,
        "Fixed surfaces",
        h.ul
          .class("grid w-full grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 xl:grid-cols-5")
          .children(
            fixedSurfaces.map((surface) =>
              h.li
                .key(surface.name)
                .class("flex items-center gap-3")
                .children(
                  swatch(h, surface.name),
                  h.span
                    .class("flex min-w-0 flex-col")
                    .children(
                      h.span.class("font-mono text-xs").children(surface.name),
                      h.span.class("type-meta").children(surface.use),
                    ),
                ),
            ),
          ),
      ),
    ],
  });

const layoutTerms = [
  ["Frame", "app-frame: 1536px maximum, border-x"],
  ["Gutters", "page-gutters: 16 / 24 / 32px at base / sm / lg"],
  ["Controls", "h-control 32px · h-control-sm 28px · p-card 16px, Nova's compact scale"],
] as const;

export const layoutSection = <M>(h: Html.H<M>, open: OpenSection<M>) =>
  section(h, {
    open,
    id: "layout",
    title: "Layout",
    description:
      "app-frame owns the 1536px maximum and the centred body; page-gutters keep content off the edges. Controls and cards take their sizes from the brand's compact spacing, which the look reads for every block.",
    content: [
      specimen(
        h,
        null,
        h.dl
          .class("grid max-w-3xl gap-6 sm:grid-cols-3")
          .children(
            layoutTerms.map(([term, detail]) =>
              h.div
                .key(term)
                .class("space-y-1")
                .children(
                  h.dt.class("text-sm font-medium").children(term),
                  h.dd
                    .class("font-mono text-xs leading-relaxed break-words text-muted-foreground")
                    .children(detail),
                ),
            ),
          ),
      ),
      specimen(
        h,
        "Spacing and reading width",
        h.div
          .class("reading-measure type-body space-y-4")
          .children(
            h.p.children(
              "Use the 4px spacing scale: gap-2 for related controls, gap-4 between fields, gap-6 between groups and gap-8 between specimens.",
            ),
            h.p.children(
              "Introductions and reading copy use reading-measure (65ch). Tables and editors use the frame's whole width.",
            ),
          ),
      ),
    ],
  });
