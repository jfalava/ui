# @jfalava/ui-brand

jfalava's brand in plain CSS, with no dependencies: colours, radius, type sizes, fonts, element
defaults, type roles and layout classes. `jfa.dev/common/src/styles.css` and `fonts.css` are the
canon; this package carries the same values.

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

## With Tailwind CSS v4

```css
@import "tailwindcss";
@import "@jfalava/ui-brand/tailwind.css";
@source "./components";
```

`tailwind.css` adds the theme names (`bg-background`, `text-primary`, `rounded-lg`, `font-serif`,
`text-kbd` ...) and `dark:` under `.dark` or `[data-mode="dark"]`, and imports the plain files into
Tailwind's base and components layers, so a utility on an element overrides a role. jfa.dev's
own Tailwind classes compute the same styles with this file as with jfa.dev's.

## Fonts

`fonts.css` names its files relative to itself (`./fonts/...`), so build with a bundler that
rewrites CSS URLs, such as Vite (which Astro and `@tailwindcss/vite` use). The Tailwind CLI inlines
the file without rewriting them. The fonts are under the SIL Open Font License 1.1, with the texts
in `LICENSES/`; the rest of the package is MIT.
