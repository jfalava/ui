# @jfalava/ui-effect-ui

Web UI components for [Effect UI](https://ui.effect.website) apps (`effect/ui`, Effect 4.2 and
later), first drawn for the tBC admin in Foldkit:

- **Toasts** (`/toast`): import `@jfalava/ui-effect-ui/toast.css` and wrap the app with
  `Toasts(h, { children, label, closeLabel })`. Send `RequestedAdd` to `ToastProvider`
  from `effect/ui/kit` with a stable ID to replace feedback on repeat actions. `action` gives
  chosen toasts an icon button, drawn as the close button is, whose message goes to the
  component that draws `Toasts`.
- **Sidebar** (`/sidebar`): grouped navigation with a collapsible desktop rail and an Effect
  drawer on phones. Import `@jfalava/ui-effect-ui/sidebar.css` and use `auto minmax(0, 1fr)`
  for the desktop grid. Use `SidebarLabel` inside your own links and footer controls. Supply
  a group `href` when its heading links to a page. The app owns the rail and drawer state.
- **Omnibar** (`/omnibar`): the search bar for an app's header. On a page with its own search it
  is that page's search, with a scope chip, filter chips, typed conditions (`rating:e`, then
  Space) and a + Filter picker. Dropping the scope, or a page without a search, searches the
  whole app: pages and actions as you type, records on Enter. `/` focuses it anywhere, unless
  the app turns that off. An app can choose what an empty bar lists, as a picker does.
- **Vellum** (`/vellum`): a Markdown body edited one block at a time. Each block renders until it
  is clicked, then its Markdown is edited in place; a bar turns the block, or only its selected
  lines, into another kind. Handles reorder blocks (pointer or keyboard, through the kit's
  `SortableList`), a + under each inserts one, and a toggle swaps in one textarea for the whole
  body.
- **Folio** (`/folio`): a full-window writer for one record, with its own undo history. A bar
  (back, Undo and Redo, a tray slot, page tools, Details, Save), the document column with title,
  lead and field cards, a settings panel, a phone bar, and the dialog that asks before unsaved
  work is thrown away. Comes with the History it undoes through and schema validation with
  per-field errors.
- **Hotkeys** (`/hotkeys`): keyboard shortcuts through
  [TanStack Hotkeys](https://tanstack.com/hotkeys), which matches chords as each platform types
  them, as a Stream of Messages for a Subscription; app commands on Ctrl+Alt (Ctrl+⌘ on macOS);
  and key caps and shortcut hints labelled as the user's platform names its keys.
- **CommandPalette** (`/palette`): the Omnibar in a dialog over the whole app, opened with ⌘K
  (Ctrl+K elsewhere) even while typing, the app command chord + K, or `/` outside a text field.
  Lists the app's suggestions and actions, can search record sources as you type, and reports
  ⌘Enter as a pick for a new tab. Its search-everything row hands the text to the app's search
  page, and gives way to a lone match.
- **SettingsWindow** (`/settings`): settings in a window over the app, as Claude shows them:
  sections in groups down the left (a row of tabs on phones), the open one on the right, and
  `SettingRow` for a label, a hint and a control.
- **Ledger** (`/ledger`): a table of records. Sortable headings sort by their column, as links
  for a sort kept in the address or as Messages for one kept in the Model, and rows can carry
  handles that reorder them (pointer or keyboard, through the kit's `SortableList`), switched off
  while a column sort hides the rows' own order.

ESM only, compiled JS with `.d.ts`. `effect` is a peer dependency. Every `effect/ui` API is
unstable while Effect UI is in preview, so expect this package to follow its breaking changes.

## Styling

Classes are Tailwind CSS v4 utilities on @jfalava/ui-brand's tokens. Save is drawn in the brand's `success` colour. Import the theme after
Tailwind, in place of `@jfalava/ui-brand/tailwind.css`:

```css
@import "tailwindcss";
@import "@jfalava/ui-effect-ui/theme.css";
```

It adds the surface steps the components use (`surface`, `raised`, `nested`, `faint`), the lit
panel edge on dark (`inset-shadow-lit`) and `shadow-overlay`, and points Tailwind at the
package's `dist` so their classes are generated.

The Omnibar does not need Tailwind's preflight: its controls carry the reset preflight would give
them, so a site that loads only Tailwind's theme and utilities draws it the same. It takes its
font family and line height from the page.

## Languages

Every word a component shows or reads out comes from its `labels`, English unless the app passes
others: `omnibarLabels`, `commandPaletteLabels` (the Omnibar's and the palette's own),
`settingsLabels` and `ledgerLabels`, each with its type (`OmnibarLabels` and so on). Pass only the
ones to change; the rest stay English. A label that takes a value is a whole sentence, so each
language puts the value where it goes. The Omnibar's and the palette's props are a Schema, so
their labels are templates with `{name}` where the value goes, and their types refuse a template
without it. The SettingsWindow's and the Ledger's are functions.

```ts
Omnibar(h, { props: { ...props, labels: { searchEverythingFor: "Buscar «{text}» en todo" } }, onEmit });
CommandPalette(h, { props: { ...props, labels: { newTabHint: "{keys} abre en una pestaña nueva" } }, onEmit });
SettingsWindow(h, { ...config, labels: { title: "Ajustes", close: () => "Cerrar ajustes" } });
Ledger(h, { ...config, labels: { empty: "No hay nada.", reorder: (label) => `Mover ${label}` } });
```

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
    // Optional: what an empty bar lists, in place of eight of the index's actions.
    suggestions: [{ label: "Recent", items: recent }],
    // Optional, true unless set: whether / focuses this omnibar.
    shortcut: true,
    // Optional, true unless set: whether the app has record sources to search on Enter.
    records: true,
    // Optional: search the record sources on each change of the text instead of on Enter.
    live: false,
    // Optional: a row that opens the app's search page for the text; first unless one row matches.
    seeAll: "Search everything",
    // Optional: a counter the app bumps to focus this omnibar's field; 0 never focuses.
    focusRequest: 0,
  },
  onEmit: {
    ChangedText: ({ text }) => Message.ChangedSearch({ text }),
    SubmittedText: ({ text }) => Message.SubmittedSearch({ text }),
    PickedCondition: ({ key, value, text }) => Message.ToggledCondition({ key, value, text }),
    RemovedFilter: ({ key }) => Message.RemovedCondition({ key }),
    // isNewTab: ⌘ (Ctrl elsewhere) was held on Enter or the click.
    Navigated: ({ href, isNewTab }) => Message.Navigated({ href, isNewTab }),
    SearchedRecords: ({ query }) => Message.SearchedRecords({ query }),
    // The seeAll row was picked: show every match for the query.
    SearchedAll: ({ query, isNewTab }) => Message.OpenedSearch({ query, isNewTab }),
  },
});
```

A picker, such as an empty page in a split view, lists its choices on an empty bar with
`suggestions`, each group under its label, and a pick emits `Navigated`. Typing searches `index`,
so put the same results there to find them by name, and give each result a key no other result
shares. Without record sources, set `records: false`: typed text then lists only the matching
`index` results, Enter picks the first, and `SearchedRecords` is never emitted. With several omnibars on a page, each listens for `/` and the last to start wins: set
`shortcut: false` on all but the one `/` should focus, which also hides its `/` hint.

To focus an omnibar from the app's own shortcut, bump a counter and pass it as `focusRequest` to
that omnibar, and 0 to the others. The field takes focus when the omnibar mounts with a non-zero
value and each time the value changes to another non-zero one; passing the same value again does
nothing.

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

A link in a block is drawn but not followed: a click on it opens the block, as a click anywhere
else in the block does, and its tooltip shows the URL. Reference-style links (`[text][ref]`) show
as typed, because Effect's Markdown parser does not resolve them.

## Folio

The page owns the draft, its History and the save; Folio draws them. Snapshot whatever an undo
restores (the draft, and anything else such as the language showing), record each Message with
`History.record`, and apply `History.travel` on Undo and Redo. Typing into one field is one
undo step per word when the Message names the field in `typing`.

```ts
import {
  Bar,
  DocumentColumn,
  History,
  PhoneBar,
  SaveState,
  Screen,
  TitleField,
  revalidate,
  validate,
} from "@jfalava/ui-effect-ui/folio";

const Editor = Schema.Struct({
  draft: Draft,
  history: History.History(Draft),
  save: SaveState,
});

const check = validate(PostRequest); // field errors keyed by the first path segment

const edit = (editor: Editor, draft: Draft, typing?: History.Typing): Editor => {
  const isEdit = History.changed(editor.draft, draft);
  return {
    ...editor,
    draft,
    history: History.record(editor.history, editor.draft, isEdit, typing),
    save: isEdit ? revalidate(editor.save, () => check(draft)) : editor.save,
  };
};

Screen(h, {
  formId: "post",
  label: "Edit post",
  onSubmit: Message.Saved(),
  isBusy,
  bar: Bar(h, {
    back: { href: "/posts", label: "Posts" },
    history: { state: editor.history, onUndo: Message.Undid(), onRedo: Message.Redid() },
    isDirty,
    isBusy,
    save: { formId: "post", label: "Save post", isSaving, isNew: false, shortcut: "Mod+S" },
  }),
  document: DocumentColumn(h, [TitleField(h, { ... }), Vellum(h, { ... })]),
  settings: undefined,
  phoneBar: PhoneBar(h, { cancelHref: "/posts", save, isBusy }),
});
```

The page binds the keys: `historyBindings` gives Undo and Redo for `Hotkeys.stream`, inputs
included, and the bar only shows the save shortcut you pass. `Screen` carries `data-writing`, so
the app's CSS can hide its own chrome while a writer shows.

## Hotkeys

A binding table becomes a Stream of Messages; wrap it in a Subscription so the keys are bound
only while the page wants them. Chords are TanStack Hotkeys strings, where `Mod` is ⌘ on Apple
platforms and Ctrl elsewhere.

```ts
import { historyBindings } from "@jfalava/ui-effect-ui/folio";
import * as Hotkeys from "@jfalava/ui-effect-ui/hotkeys";

subscriptions: (model) => [
  isWriting &&
    Subscription.make(
      "keys",
      Hotkeys.stream({
        bindings: [
          ...Hotkeys.commandBindings("S", () => Message.RequestedSave()),
          ...historyBindings(Message.PressedUndo(), Message.PressedRedo()),
          { keys: "Escape", mapEvent: () => Message.PressedEscape() },
        ],
      }),
    ),
],
```

Bindings stay quiet inside inputs unless `whileTyping: "Allow"`, call `preventDefault` unless told
not to, and leave the event to other listeners. `commandBindings` binds an app command on both
Ctrl+Alt and Ctrl+⌘, so a habit from either platform works; `commandChord` is the local one to
show. `ShortcutHint(h, chord)` draws the chord's caps beside a label from `lg` (or `xl`), hidden
from assistive tech, which reads the control's `aria-keyshortcuts` (`resolveMod(chord)`);
`labelOf` is the same chord as text, for a tooltip.

## CommandPalette

The app owns `open` and the results; the palette owns its shortcuts and the bar, which starts
empty each time it opens. Escape, a press outside or the shortcut again closes it.

```ts
import { CommandPalette } from "@jfalava/ui-effect-ui/palette";

CommandPalette(h, {
  key: "palette",
  props: {
    id: "palette",
    open: model.isPaletteOpen,
    placeholder: "Search or run a command",
    index, // pages and actions, as the Omnibar's
    suggestions, // optional: what the empty bar lists
    results, // what the record sources found
    searching,
    live: true, // optional: ask the record sources as the text changes
    seeAll: "Search everything", // optional: a row for the app's search page
  },
  onEmit: {
    RequestedOpen: () => Message.OpenedPalette(),
    RequestedClose: () => Message.ClosedPalette(),
    // Close the palette here too: it stays open until the app says otherwise.
    Navigated: ({ href, isNewTab }) => Message.PickedFromPalette({ href, isNewTab }),
    SearchedRecords: ({ query }) => Message.SearchedRecords({ query }),
    SearchedAll: ({ query, isNewTab }) => Message.OpenedSearch({ query, isNewTab }),
  },
});
```

With `seeAll`, Enter on typed text opens the app's search page, unless exactly one row matches
and the record sources are done: then Enter opens that row.

`/` matches the character typed, not a physical key, so it works on layouts that type it with
Shift, such as Shift+7 on a Spanish keyboard. Give an app's other omnibars `shortcut: false` so
`/` reaches the palette.

## SettingsWindow

The app owns whether the window is open and which section shows, and passes that section's
content. A section can hold components that read Queries or run Commands.

```ts
import { SettingRow, SettingsWindow } from "@jfalava/ui-effect-ui/settings";

SettingsWindow(h, {
  open: model.settings !== null,
  groups: [
    [{ id: "appearance", label: "Appearance", icon: PaintBoardIcon }],
    [{ id: "privacy", label: "Privacy", icon: Shield01Icon }],
  ],
  active: model.settings ?? "appearance",
  onSelect: (section) => Message.OpenedSettings({ section }),
  onClose: () => Message.ClosedSettings(),
  children: [
    SettingRow(h, {
      as: "label", // the whole row toggles the switch
      label: "Remember my preferences",
      hint: "Functional cookies, such as the theme.",
      control: h.input.attrs({ type: "checkbox", role: "switch" }),
    }),
  ],
});
```

## Ledger

The page owns the rows, the sort and the order. A sort is `{ column, descending }`, or `null`
for the rows' own order, and a column with a `sortKey` sorts by it; a heading's click asks for `nextSort`: a new column in its first
direction, the same column flipped, then back to `null`. Sort on the server, or in the browser
with `sortRows`, which compares text by locale with numbers in order, keeps ties in their order
and puts rows without a value last.

```ts
import { Ledger, sortRows } from "@jfalava/ui-effect-ui/ledger";

Ledger(h, {
  label: "Downloads",
  columns: [
    { id: "name", heading: "Name", cell: (row) => row.name, sortKey: "name", isRowHeader: true },
    { id: "size", heading: "Size", cell: (row) => bytes(row.size), sortKey: "size",
      isDescendingFirst: true, align: "end" },
    { id: "actions", heading: "Actions", isHeadingHidden: true, cell: (row) => actions(h, row) },
  ],
  rows: sortRows(rows, sort, { name: (row) => row.name, size: (row) => row.size }),
  rowId: (row) => row.id,
  sort,
  // A link, so the sort is in the address and Back walks it:
  sortTo: { href: (next) => Route.Downloads.href({ search: searchOf(next) }) },
  // Or a Message, for a sort kept in the Model:
  // sortTo: { message: (next) => Message.ChangedSort({ sort: next }) },
  // Optional: handles that reorder the rows, off while `sort` is not null.
  reorder: {
    onReorder: (from, to) => Message.Reordered({ from, to }),
    labelOf: (row) => row.name,
  },
  empty: "No downloads match.",
});
```

Headings carry `aria-sort`, and the column marked `isRowHeader` names each row for screen
readers. The table scrolls sideways in its own box when it is wider than its container. The
handles announce each move in English unless `reorder.announce` writes the sentence.
