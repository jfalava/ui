# @jfalava/ui-brand

jfalava's brand in plain CSS, with no dependencies: colours, radius, type sizes, fonts, element
defaults, type roles and layout classes. This package is the brand's source: jfa.dev imports
`tailwind.css` as its whole theme, and the Nimbus docs sites map `tokens.css` onto their own names.

The Hybrid palette pairs Blood's neutral text with paper and sand in light mode and slate in
dark mode. Use `--jfa-heading` for titles, `--jfa-action` for gold actions and `--jfa-selection`
for purple selections.
Use `--jfa-border` for dividers and the stronger `--jfa-input` for field outlines.

## Atlas iconography

`@jfalava/ui-brand/symbol.svg` is the circular brand mark adapted from the Atlas share cards.
Use it at 32 px or larger so the engraved sun and dunes stay distinct.
The icons share its 128 × 128 canvas and transparent corners. Each SVG stands alone
without fonts or CSS. Import `@jfalava/ui-brand/atlas/star.svg` or replace `star` with `sun`,
`eclipse`, `moon`, `comet`, `ornithopter`, `orbit`, `lyra`, `binary`, `black-hole`, `heighliner`,
`pulsar`, `supernova`, `galaxy`, `quasar`, `crysknife`, `magnetar`, `nebula`, `lens`, `spice`,
`jupiter`, `transit`, `pleiades`, `gom-jabbar`, `flare`, `wormhole`, `foldspace`, `waves`, `tidal`, `kilonova`,
`sandworm`, `web`, `gamma`, `echo`, `thumper` or `frb`.

Those paths serve Atlas Night (gold on slate). For Atlas Day (ink and brass on paper), use
`@jfalava/ui-brand/day/symbol.svg` or `@jfalava/ui-brand/day/atlas/star.svg` and the same filenames.
Edit the Night originals, then run `bun run atlas` in `brand/` to regenerate `day/` from the
artwork and `tokens.json`. `bun run atlas:check` checks that the two sets match.

## Without Tailwind

```css
@import "@jfalava/ui-brand"; /* everything below, in this order */
```

| File          | What it holds                                                                                                                                                                                                                                                |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `fonts.css`   | IBM Plex Sans (UI), Zilla Slab (text people type) and Google Sans Code (code, keys)                                                                                                                                                                          |
| `tokens.css`  | `--jfa-*` colours, radius, small type sizes and font stacks; dark values on and under `.dark` or `[data-mode="dark"]`                                                                                                                                        |
| `base.css`    | Element defaults: page colours and fonts, dotted links, Zilla Slab in inputs, border-box sizing                                                                                                                                                              |
| `classes.css` | Type roles (`type-page-title`, `type-section-title`, `type-body`, `type-ui`, `type-compact`, `type-meta`, `type-label`), layout classes (`app-frame`, `page-gutters`, `header-gutters`, `reading-measure`) and jfa.dev's `ui-input` and `ui-button` defaults |
| `brand.css`   | All of the above; the package's main entry                                                                                                                                                                                                                   |

Import single files to take only part of it, such as `@jfalava/ui-brand/tokens.css` to map the
tokens onto your own names (`--nb-background: var(--jfa-background)`). To keep the brand below your
own styles, import it into a cascade layer: `@import "@jfalava/ui-brand" layer(brand);`.

Look and Astro also import `@jfalava/ui-brand/grain.css` separately. It supplies `--jfa-grain`
for `background-image` (Paper or Charcoal) and `--jfa-grain-size` for `background-size`.

## With Tailwind CSS v4

```css
@import "tailwindcss";
@import "@jfalava/ui-brand/tailwind.css";
@source "./components";
```

`tailwind.css` adds the theme names (`bg-background`, `text-primary`, `rounded-lg`, `font-serif`,
`text-kbd` ...) and `dark:` under `.dark` or `[data-mode="dark"]`, and imports the plain files into
Tailwind's base and components layers, so a utility on an element overrides a role.

## Spacing

The brand's compact density comes from shadcn/ui's Nova style: the sizes it repeats across its
components, named after what they size. They are `--jfa-spacing-*` in `tokens.css` and Tailwind
spacing names in `tailwind.css`, so `h-control`, `px-control-inset` and `p-card` work wherever a
number would, and numbered utilities (`gap-2`) keep Tailwind's 0.25rem step.

| Name            | Value    | Sizes                                         |
| --------------- | -------- | --------------------------------------------- |
| `control`       | 2rem     | buttons, inputs, select triggers, tab lists   |
| `control-sm`    | 1.75rem  | small buttons and selects                     |
| `control-xs`    | 1.5rem   | extra-small buttons                           |
| `control-lg`    | 2.25rem  | large buttons                                 |
| `control-inset` | 0.625rem | the padding inside a control                  |
| `control-gap`   | 0.375rem | an icon beside a control's label              |
| `card`          | 1rem     | a card's padding and the gap between its parts |
| `card-sm`       | 0.75rem  | a small card's                                |
| `dialog`        | 1rem     | a dialog's padding and gap                    |
| `popup`         | 0.25rem  | a menu's or list's padding                    |
| `item-x`        | 0.375rem | a menu or list row's inline padding           |
| `item-y`        | 0.25rem  | a menu or list row's block padding            |
| `cell`          | 0.5rem   | a table cell's padding                        |
| `row`           | 2.5rem   | a table's heading row                         |

Controls are 2rem tall, below a comfortable touch target, so `.ui-button` and `.ui-input` with
`density-auto` still grow to 2.75rem on screens narrower than 48rem.

Merging classes with tailwind-merge or [cn](https://github.com/shadcn-ui/cn) needs the brand's
custom text sizes and spacing names, or `cn("text-kbd text-primary")` reads `text-kbd` as a colour
and drops it, and `cn("h-8 h-control")` keeps both:

```ts
import { createCn } from "cn/config"; // or extendTailwindMerge from "tailwind-merge"
import merge from "@jfalava/ui-brand/tailwind-merge.json" with { type: "json" };

export const cn = createCn(merge);
```

## Outside CSS

`tokens.json` holds the same tokens for what cannot read CSS: web manifests, OG image renderers,
terminals and other languages. Each colour has its CSS value and an sRGB hex (`#rrggbbaa` when it
has alpha); `color.dark` is the full dark set. Fonts give the family and the CSS stack, and
`spacing` the sizes above in rem.

```ts
import tokens from "@jfalava/ui-brand/tokens.json" with { type: "json" };

tokens.color.light.primary.hex; // "#68247f", for a manifest's theme_color
```

`ttf/` holds IBM Plex Sans Regular, SemiBold and Bold as static TTF, from IBM's
`@ibm/plex-sans@1.3.6` release, for renderers such as Satori and canvaskit that read neither woff2
nor variable fonts. Beside them, for native apps, are IBM Plex Sans and Google Sans Code as
variable TTF and Zilla Slab Regular and SemiBold, from Google Fonts' `ofl/` (Plex pinned to its
normal width), cut to the Latin and Latin Extended ranges `fonts.css` gives their woff2 subsets.

`tokens.css` is the source: after changing it, run `bun run tokens` to rewrite `tokens.json` and
`tailwind-merge.json`; `bun run check` fails while they are out of date.

## Fonts

`fonts.css` names its files relative to itself (`./fonts/...`), so build with a bundler that
rewrites CSS URLs, such as Vite (which Astro and `@tailwindcss/vite` use). The Tailwind CLI inlines
the file without rewriting them. The fonts, in `fonts/` and `ttf/`, are under the SIL Open Font
License 1.1, with the texts in `LICENSES/`; the rest of the package is MIT.
