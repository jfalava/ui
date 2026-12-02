# @jfalava/ui-effect-ui

Web UI components for [Effect UI](https://ui.effect.website) apps (`effect/ui`, Effect 4.2 and
later), first drawn for the tBC admin in Foldkit:

- **Omnibar** (`/omnibar`): the search bar for an app's header. On a page with its own search it
  is that page's search, with a scope chip, filter chips, typed conditions (`rating:e`, then
  Space) and a + Filter picker. Dropping the scope, or a page without a search, searches the
  whole app: pages and actions as you type, records on Enter. `/` focuses it anywhere.
- **Vellum** (`/vellum`): a Markdown body edited one block at a time. Each block renders until it
  is clicked, then its Markdown is edited in place; a bar turns the block, or only its selected
  lines, into another kind. Handles reorder blocks (pointer or keyboard, through the kit's
  `SortableList`), a + under each inserts one, and a toggle swaps in one textarea for the whole
  body.

ESM only, compiled JS with `.d.ts`. `effect` is a peer dependency. Every `effect/ui` API is
unstable while Effect UI is in preview, so expect this package to follow its breaking changes.

## Styling

Classes are Tailwind CSS v4 utilities on @jfalava/ui-brand's tokens. Import the theme after
Tailwind, in place of `@jfalava/ui-brand/tailwind.css`:

```css
@import "tailwindcss";
@import "@jfalava/ui-effect-ui/theme.css";
```

It adds the surface steps the components use (`surface`, `raised`, `nested`, `faint`), the lit
panel edge on dark (`inset-shadow-lit`) and `shadow-overlay`, and points Tailwind at the
package's `dist` so their classes are generated.

## Omnibar

The page owns its search: it passes it in as `page` and applies what the omnibar emits.

```ts
import { Omnibar } from "@jfalava/ui-effect-ui/omnibar";

Omnibar(h, {
  props: {
    id: "omni",
    placeholder: "Search pages, posts, tags…",
    page: { scope: "Posts", placeholder: "Search posts", text, filters, conditions, submits: true },
    index, // pages and actions, searched as you type
    results, // what the record sources found for the last SearchedRecords
    searching,
    big: false, // true for a home page's centred bar
  },
  onEmit: {
    ChangedText: ({ text }) => Message.ChangedSearch({ text }),
    SubmittedText: ({ text }) => Message.SubmittedSearch({ text }),
    PickedCondition: ({ key, value, text }) => Message.ToggledCondition({ key, value, text }),
    RemovedFilter: ({ key }) => Message.RemovedCondition({ key }),
    Navigated: ({ href }) => Message.Navigated({ href }),
    SearchedRecords: ({ query }) => Message.SearchedRecords({ query }),
  },
});
```

## Vellum

The page owns the Markdown, so its undo history, drafts and saving stay the page's: `markdown`
comes in and every edit goes out as `Changed`. Vellum owns only which block is open, and a
`markdown` that no longer matches it (an undo, a reload) closes it.

```ts
import { Vellum, allKinds } from "@jfalava/ui-effect-ui/vellum";

Vellum(h, {
  props: { id: "body", label: "Body", markdown: model.body, kinds: allKinds, error: null },
  onEmit: { Changed: ({ markdown }) => Message.ChangedBody({ markdown }) },
});
```

`kinds` limits the block kinds offered (`text`, `heading`, `list`, `quote`, `code`, `image`), for
a page whose public rendering keeps fewer. Blocks are cut with `marked`'s lexer, which reports
where each block starts, and rendered with `effect/ui/html`'s Markdown views.
