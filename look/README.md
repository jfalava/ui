# @jfalava/ui-look

jfalava's look for [@jfalava/ui-effect-ui](https://www.npmjs.com/package/@jfalava/ui-effect-ui)'s blocks, which draw none of their own,
and for the controls around them, as one Tailwind CSS v4 stylesheet on
[@jfalava/ui-brand](https://www.npmjs.com/package/@jfalava/ui-brand)'s theme.

```sh
bun add @jfalava/ui-look @jfalava/ui-effect-ui tailwindcss
```

## Import

```css
@import "@jfalava/ui-effect-ui/layout.css";
@import "tailwindcss";
@import "@jfalava/ui-look";
```

`layout.css` comes first so its layer comes before Tailwind's. `look.css` imports
`@jfalava/ui-brand/tailwind.css` itself, so don't import that again. Every rule is in Tailwind's
`components` layer, so the app's utilities win over it.

If your app supplies its own theme and layout, import only the colors after your block styles:

```css
@import "@jfalava/ui-look/controls.css" layer(components);
```

The sidebar, segments, plain pills and buttons use your `--primary`, `--background` and
`--foreground`. Custom buttons can use `--control-tint` and `--control-hover` directly.
The full stylesheet already includes these rules.

The browser's own `select` arrow ignores padding and sits on the edge. `.ui-field`, `.ui-menu-select`
and `.ui-tone-select` replace it. A select of your own can draw the same arrow:

```css
.my-select {
  appearance: none;
  padding-right: 1.75rem;
  background: var(--control-chevron) right 0.5rem center / 1rem no-repeat;
}
```

It adds to the brand's theme the surface steps the parts draw on: `bg-surface` (a field, a card),
`bg-raised` (a popover, a chip), `bg-nested` (a selection inside either), `text-faint`,
`inset-shadow-lit` (a panel's lit edge), `inset-shadow-sunk` (a recessed field) and `shadow-overlay`. In the base layer, pressable
controls get the pointer cursor; on touch screens every field reads at 16px, so iOS Safari doesn't
zoom into it.

Letterpress raises buttons and presses fields and the current sidebar row into their surfaces.
Gold marks the main action in both modes. Purple marks selections.
Use `aria-current="page"` for a selected segment link and `aria-pressed="true"` for a selected
button.

The sidebar, header, tabs and panes share a fine grain: paper in light mode and charcoal in dark
mode. The collapsed rail sits flush with the header in both modes. The expanded, docked sidebar
keeps a lit edge and transparent gutter in dark mode. In light mode, sand fills the gutter so the
page behind it can't tint the edges. Only the floating panel and phone drawer cast a shadow.

With `controls.css` alone the sidebar takes a tint of your `--primary` instead. The docked sidebar
lets the page background show through, and the rail and phone drawer stay opaque over text.

## What it draws

Every part in effect-ui's [Parts](https://github.com/jfalava/ui/tree/main/effect-ui#parts) table, `Frame` included, and these
controls of the app's own:

| Class | What it is | Attributes |
| --- | --- | --- |
| `.ui-button` | A page button, on `surface`; inside `.ui-card`, on the page's colour with an edge | `data-variant`: `primary` (antique gold), `danger` (red text, for what can't be undone or takes something away), `destructive` (filled red, for doing it); `data-size="sm"` for a row's actions; `disabled` |
| `.ui-card` | A card on the page: `surface`, a border and `p-card` |  |
| `.ui-field` | A label around its caption and an `input`, `select` or `textarea` | `data-changed` once it differs from what is stored; `data-invalid` on the label, or `aria-invalid="true"` on the control, once it is refused |
| `.ui-tone-select` | A `select` tinted like a pill, for a status that changes on pick | `data-tone`: `plain`, `red`, `orange`, `green`, `blue`, `purple`; `disabled` while it saves |
| `.ui-frame-*` | effect-ui's `Frame`: the page's sticky header and `main` | `.ui-frame-menu` hides from `md`, where the sidebar shows |

Whether the sidebar and the frame's header step aside while Folio shows is the app's call: key
it on `.ui-folio[data-writing]`, which Folio's `Screen` carries.
