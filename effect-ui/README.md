# @jfalava/ui-effect-ui

Web UI components for [Effect UI](https://ui.effect.website) apps (`effect/ui`, Effect 4.2 and
later), first drawn for the tBC admin in Foldkit. They draw no look of their own: each part has a
stable class and its state as attributes, for the app to style ([Styling](#styling)).

- **SectionTabs** (`/section-tabs`): pass a group `label`, the `current` section ID and either
  `links` with `href` for routes or `buttons` with `onSelect` messages for local views. Each
  item has an `id` and a `label`. The app owns the content below the strip.
- **ChromeTabs** (`/chrome-tabs`): a controlled strip with a panel per entry, a list of open
  entries, inline rename, a context menu and drag targets. A split group has one entry with
  several page labels. Use the group's ID for selection and the page ID for focus.
- **SplitPanes** (`/split-panes`): render one group in columns or rows. Measure its container
  with `Stage`, check `fitsSplit` before accepting a drop and supply the proposed group as the
  preview. `dividerShare` converts pointer movement into the ratio for `resize`. A focused
  divider moves with the arrow keys, Home and End, and `onResize` gives the ratio directly, as it
  does for a double-click.
- **Workspace** (`/workspace`): pure operations on ordered groups of panes. Each pane has an
  `id` and your own data. Use `schema` with the pane schema for the live model, `snapshot` and
  `restore` for persistence. The app chooses which fields to save and when to navigate.
- **Tab history** (`/tab-history`): a Workspace whose panes are browser tabs, each with its own
  Back and Forward. Call `make` with how your routes print, resolve and name Home, and hold
  `schema(route).TabSet` in the model. Each operation returns the next set and the URL to
  navigate to, if it changed: push it when the step says `push`, otherwise replace. Pass every
  router navigation to `follow`. `save` and `restore` keep the tabs between visits.
- **Toasts** (`/toast`): wrap the app with `Toasts(h, { children, label, closeLabel })`. Send `RequestedAdd` to `ToastProvider`
  from `effect/ui/kit` with a stable ID to replace feedback on repeat actions. `action` gives
  chosen toasts an icon button, drawn as the close button is, whose message goes to the
  component that draws `Toasts`.
- **Sidebar** (`/sidebar`): grouped navigation with a desktop panel that collapses to a rail,
  and an Effect drawer for phones. Use `SidebarLabel` inside your own links and footer controls.
  Supply a group `href` when its heading links to a page. The app owns the rail and drawer
  state, and its CSS draws the rail and the breakpoint between panel and drawer.
- **Omnibar** (`/omnibar`): the search bar for an app's header. On a page with its own search it
  is that page's search, with a scope chip, filter chips, typed conditions (`rating:e`, then
  Space) and a + Filter picker. Dropping the scope, or a page without a search, searches the
  whole app: pages and actions as you type, records on Enter. `/` focuses it anywhere, unless
  the app turns that off. An app can choose what an empty bar lists, as a picker does.
- **Vellum** (`/vellum`): a Markdown body edited one block at a time. Each block renders until it
  is clicked, then its Markdown is edited in place, with its controls on top of it: a bar of
  icons floating over the block, or icons with words inside it. They move the block (drag, Up and
  Down, or the handle from the keyboard, through the kit's `SortableList`), add one beside it, turn
  it or only its selected lines into another kind, and remove it. A toggle swaps in one textarea
  for the whole body.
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
- **SidebarMenu** (`/menu`): quick settings in a popover over a Sidebar footer row, as tBC's
  admin draws Appearance: `ThemeModeSegments` for Light, Dark and System, `MenuRow` with
  `MenuSelect` for a named dropdown, `MenuCheck`, and `MenuLabel`, `MenuSeparator` and
  `MenuNote` between them. The app owns whether it is open and what each row sets.
- **Frame** (`/frame`): a page beside the Sidebar: a sticky header with the drawer button for
  phones, the page's title and its search, then the page in `main#content`.
- **Preferences** (`/preferences`): the colour mode (light, dark or system, painted as
  `data-mode` on `<html>`) and the Sidebar's collapsed rail, kept in localStorage, with
  `themeModeScript()` to inline in the page's `<head>` so the stored mode paints before first paint.
- **Icon** (`/icon`): the helper the blocks draw Hugeicons with, for an app's own controls.
- **Ledger** (`/ledger`): a table of records. Sortable headings sort by their column, as links
  for a sort kept in the address or as Messages for one kept in the Model, and rows can carry
  handles that reorder them (pointer or keyboard, through the kit's `SortableList`), switched off
  while a column sort hides the rows' own order.

ESM only, compiled JS with `.d.ts`. `effect` is a peer dependency. Every `effect/ui` API is
unstable while Effect UI is in preview, so expect this package to follow its breaking changes.

## Styling

The blocks draw no look of their own and need no Tailwind. Every part carries a stable
`ui-*` class, and its state is an ARIA attribute it already needs (`aria-selected`,
`aria-pressed`, `aria-current`, `aria-expanded`, `aria-sort`, `aria-invalid`, `disabled`) or a
`data-*` attribute, so an app styles them with plain CSS on its own scale, or with Tailwind's
`@apply`:

```css
.ui-omnibar-row { display: flex; align-items: center; gap: 0.5rem; min-height: 2.25rem; }
.ui-omnibar-row[aria-selected="true"] { background: var(--nested); }
```

Icons are 1em square by their attributes, which any CSS overrides; their stroke widths follow a
`stroke-width` rule on their shapes (`.ui-side-label svg * { stroke-width: 1.7 }`). The Effect
kit's own parts keep their attributes too, such as `data-starting-style`, `data-ending-style` and
`data-swiping`. Ledger columns and rows, `ToolButton` and `ToolLink` still take the app's
`className`.

### layout.css

The one stylesheet, `@jfalava/ui-effect-ui/layout.css`, holds only the layout the blocks need
to work: the `display: contents` wrappers, the dialogs' and the drawer's fixed layers, the toast
popover's place along the bottom without the browser's frame, limited toasts hidden, the
omnibar's dropdown and its press-outside catcher, and the movement of a swipe. It sets no
colours, fonts or sizes, and every rule is inside `:where()` in the `ui-effect-ui` cascade
layer. The layer has to come before the app's own, so import it before anything that declares
layers, Tailwind included, or name it first:

```css
@import "@jfalava/ui-effect-ui/layout.css";
@import "tailwindcss";
/* or: @layer ui-effect-ui, theme, base, components, utilities; */
```

Labels only screen readers hear are hidden inline, as the kit hides its live regions, so they
need no stylesheet.

### Parts

| Block | Parts | State |
| --- | --- | --- |
| Toasts | `.ui-toast-host`, `.ui-toasts` (the viewport), `.ui-toast`, `.ui-toast-icon`, `.ui-toast-content`, `.ui-toast-title`, `.ui-toast-description`, `.ui-toast-action`, `.ui-toast-close` | the kit's `data-type`, `data-limited`, `data-swiping`, `data-starting-style`, `data-ending-style` on `.ui-toast` |
| Sidebar | `.ui-side-layout`, `aside.ui-side`, `.ui-side-panel`, `.ui-side-head`, `.ui-side-toggle`, `.ui-side-close`, `.ui-side-nav`, `.ui-side-group`, `.ui-side-heading`, `.ui-side-label`, `.ui-side-foot`, `.ui-side-backdrop`, `.ui-side-drawer` | `data-rail` and `data-rail-settling` on `.ui-side`; `aria-current` on links and linked headings; `aria-expanded` on the toggle |
| Omnibar | `.ui-omnibar`, `.ui-omnibar-field`, `.ui-omnibar-icon`, `.ui-omnibar-chip`, `.ui-omnibar-chip-remove`, `.ui-omnibar-input`, `.ui-omnibar-slash`, `.ui-omnibar-filter`, `.ui-omnibar-dismiss`, `.ui-omnibar-list`, `.ui-omnibar-section`, `.ui-omnibar-row`, `.ui-omnibar-lead`, `.ui-omnibar-row-text`, `.ui-omnibar-row-label`, `.ui-omnibar-row-meta`, `.ui-omnibar-empty`, `.ui-omnibar-keys`, `.ui-omnibar-picker` (with `-picker-head`, `-picker-title`, `-picker-close`, `-picker-hint`), `.ui-omnibar-groups`, `.ui-omnibar-options`, `.ui-omnibar-option`, `.ui-omnibar-option-tick`, `.ui-omnibar-option-key`; `TonePill`'s `.ui-pill` | `data-big` on `.ui-omnibar`; `data-scope` on the scope chip; `aria-selected` on rows; `data-lead` (`page`, `action`, `record`, `search`, `condition`, `thumb`); `aria-expanded` on the filter button; `aria-pressed` on groups and options; `data-tone` on pills |
| CommandPalette | `.ui-palette`, `.ui-palette-backdrop`, `.ui-palette-viewport`, `.ui-palette-popup`, `.ui-palette-hint`, and the big Omnibar | `.ui-omnibar[data-big]`; the kit's dialog attributes |
| SettingsWindow | `.ui-settings`, `.ui-settings-backdrop`, `.ui-settings-viewport`, `.ui-settings-popup`, `.ui-settings-head`, `.ui-settings-title`, `.ui-settings-close`, `.ui-settings-body`, `.ui-settings-nav`, `.ui-settings-rule`, `.ui-settings-tab`, `.ui-settings-section`, `.ui-settings-heading`; `SettingRow`'s `.ui-setting-row`, `.ui-setting-text`, `.ui-setting-label`, `.ui-setting-hint` | `aria-current` on the open tab |
| SidebarMenu | `.ui-menu`, `.ui-menu-trigger` (holding `.ui-side-label`), `.ui-menu-positioner`, `.ui-menu-popup`, `.ui-menu-label`, `.ui-menu-separator`, `.ui-menu-note`, `.ui-menu-segments` (with `.ui-segment` buttons), `.ui-menu-row`, `.ui-menu-row-label`, `.ui-menu-row-control`, `.ui-menu-select`, `.ui-menu-check` | the kit's `aria-expanded` and `data-popup-open` on the trigger, `data-side` on the positioner; `aria-pressed` on segments |
| Ledger | `.ui-ledger` (with `className`), `.ui-ledger-table`, `.ui-ledger-heading`, `.ui-ledger-sort`, `.ui-ledger-sort-icon`, `.ui-ledger-row` (with `rowClass`), `.ui-ledger-cell`, `.ui-ledger-empty`, `.ui-ledger-handle-heading`, `.ui-ledger-handle-cell`, `.ui-ledger-handle`, `.ui-ledger-column-handle` | `aria-sort` and `data-align` on headings, `data-align` on cells; the kit's `data-moving` and `data-drop-position` on rows and on headings that move, `data-moving` and `data-disabled` on handles |
| Folio | `.ui-folio` (the form), `.ui-folio-body`, `.ui-folio-bar`, `.ui-folio-back`, `.ui-folio-tool` (`ToolButton`, `ToolLink` and Save), `.ui-folio-tool-icon`, `.ui-folio-tool-text`, `.ui-folio-save`, `.ui-folio-edited`, `.ui-folio-tray`, `.ui-folio-spacer`, `.ui-folio-segmented`, `.ui-folio-phone-bar`, `.ui-folio-phone-actions`, `.ui-folio-cancel`, `.ui-folio-phone-save`, `.ui-folio-document`, `.ui-folio-title`, `.ui-folio-title-input`, `.ui-folio-lead`, `.ui-folio-lead-input`, `.ui-folio-fields`, `.ui-folio-fields-title`, `.ui-folio-field`, `.ui-folio-label`, `.ui-folio-input`, `.ui-folio-description`, `.ui-folio-error`, `.ui-folio-settings` (with `-settings-head`, `-settings-title`, `-settings-close`, `-settings-panel`), `.ui-folio-discard` (with `-backdrop`, `-viewport`, `-popup`, `-title`, `-description`, `-actions`, `-keep`, `-confirm`) | `data-writing` on the form; `data-settings` on the body; `aria-pressed` and `disabled` on tools; `data-saving` on Save; `aria-invalid` and `data-mono` on inputs |
| Vellum | `.ui-vellum`, `.ui-vellum-blocks`, `.ui-vellum-item`, `.ui-vellum-block`, `.ui-vellum-rendered`, `.ui-vellum-editor`, `.ui-vellum-input`, `.ui-vellum-toolbar`, `.ui-vellum-handle`, `.ui-vellum-error`, `.ui-vellum-source`, `.ui-vellum-source-actions`, `.ui-vellum-add`, `.ui-vellum-add-label`, `.ui-vellum-add-kind`, `.ui-vellum-toggle`; floating: `.ui-vellum-float`, `.ui-vellum-tools`, `.ui-vellum-tool`, `.ui-vellum-caret`, `.ui-vellum-menu` with the shared `.ui-menu-*` parts; labelled: `.ui-vellum-actions`, `.ui-vellum-toolbar-spacer`, `.ui-vellum-remove`, `.ui-vellum-done`, `.ui-vellum-kinds`, `.ui-vellum-hint`, `.ui-vellum-edge`, `.ui-vellum-insert` | `data-controls` (`floating`, `labelled`) and `data-source` on `.ui-vellum`; `data-open` on the open item; `aria-pressed` on kinds and the toggle; the kit's `data-moving` and `data-drop-position` on items, `data-disabled` and `data-popup-open` on tools |
| Shared | `Kbd`'s `.ui-kbd` and `.ui-kbd-key`, `ShortcutHint`'s `.ui-shortcut-hint`, segmented controls' `.ui-segment` (the omnibar's groups, `Segmented`, Vellum's kinds) | `data-tone` (`muted`, `onFill`) on `.ui-kbd`; `data-key` (the cap's label, such as `⌃`) on `.ui-kbd-key`; `aria-pressed` on segments |

### What an app has to style

With `layout.css` alone every block works, but reads as unstyled HTML. Before it is usable, an
app gives:

- **A surface to everything that floats**: the omnibar's list and picker, the palette's, the
  settings window's, the sidebar menu's and the discard dialog's popups and backdrops, toasts and the sidebar
  drawer. They are transparent, so the page shows through them.
- **Layout inside composite parts**: omnibar rows, chips and pills, setting rows, sidebar
  labels, toasts and the Folio bar are inline runs of text until they get flex or grid and
  gaps.
- **Visible state**: the highlighted row (`[aria-selected="true"]`), pressed segments and
  options (`[aria-pressed="true"]`), the current page (`[aria-current="page"]`), the sorted
  column (`[aria-sort]`), numbers lined up (`[data-align="end"]`), a field's error
  (`[aria-invalid]`) and a moving row or block (`[data-moving]`, `[data-drop-position]`).
- **What depends on the viewport**: the rail (`.ui-side[data-rail]` narrows nothing by itself),
  hiding `.ui-side` where the drawer takes over, the drawer's width, the toast viewport's width,
  Folio's phone bar against the bar's Save, the settings panel and window on phones, whether
  Vellum's floating bar docks (see [Vellum](#vellum)), and where key caps and shortcut hints show.

[@jfalava/ui-look](https://www.npmjs.com/package/@jfalava/ui-look) draws all of it on `@jfalava/ui-brand`'s Tailwind theme, the look
ui.jfa.dev shows; an app on Tailwind imports it after `layout.css`, and one in plain CSS can read
the values from it.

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

`Changed` carries `typing` when the edit was typed, and leaves it out for a move, a new or removed
block, a kind or a mark. Pass it to `History.record` as it comes, with the field's name before its
key when the draft has other fields: typing is then one undo step per word in any block, and every
other edit a step of its own. A Text, Heading or Image block with nothing in it yet is not in the
Markdown, so adding, moving or closing one changes nothing for the page.

```ts
import { Vellum, allKinds } from "@jfalava/ui-effect-ui/vellum";

Vellum(h, {
  props: { id: "body", label: "Body", markdown: model.body, kinds: allKinds, error: null },
  onEmit: {
    Changed: ({ markdown, typing }) =>
      Message.ChangedBody({
        markdown,
        typing: typing && { ...typing, key: `body:${typing.key}` },
      }),
  },
});
```

`controls` picks how the open block's controls look. `"floating"`, the default, is a bar of icons
over the block, with bold, italic and link: it covers what is above the block and takes no room
in the page. `"labelled"` is a bar of icons with words inside the block, which pushes the page
down and covers nothing, and a closed block under the pointer shows Move and Add on its edge.

`layout.css` lays the floating bar over the block and keeps it in view while a long block
scrolls. In a narrow container, such as a phone, dock it at the top of Vellum by making the open
item static, as `@jfalava/ui-look` does with a container query:

```css
.ui-vellum-item[data-open]:has(> .ui-vellum-float) {
  position: static;
}
```

Set `--ui-vellum-top` to the height of anything that sticks above it in the same scroller, such as
Folio's bar; `ui-look` sets it for Folio.

Under the blocks, an empty body offers a button per kind to start with, and any other one "Add
block" button with the kinds in a menu, which adds after the last block.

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
show. `ShortcutHint(h, chord)` draws the chord's caps beside a label, hidden from assistive tech,
which reads the control's `aria-keyshortcuts` (`resolveMod(chord)`); hide `.ui-shortcut-hint`
where there is no keyboard. `labelOf` is the same chord as text, for a tooltip.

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
  // Optional: columns that move, by dragging a heading or with its handle.
  onReorderColumns: (from, to) => Message.ReorderedColumns({ from, to }),
  empty: "No downloads match.",
});
```

Headings carry `aria-sort`, and the column marked `isRowHeader` names each row for screen
readers. Give `.ui-ledger` `overflow-x: auto` for a table that scrolls sideways in its own box.
The handles announce each move in English unless `reorder.announce` writes the sentence.

With `onReorderColumns`, dragging a heading moves its column, and so does its handle: press it,
move with the arrow keys and press it again, or press another column's handle to drop it there.
Sorting does not switch it off. The page keeps the order, and `from` and `to` index into `columns`
as passed, so splice the column out at `from` and back in at `to`. A page that stores the order
should store column ids and add the columns it finds no id for, or a column added later never
shows. `labels.reorderColumn` names the handles and `labels.announce` says the moves.

A column with `isPinned` stays where it is and has no handle, for the first columns, the last ones
or both. Nothing can be dropped outside the ones that move, and `from` and `to` still index into
all of `columns`.

Two Ledgers in one view that have `reorder` or `onReorderColumns` need different `label`s, since
the label also keys their lists.
