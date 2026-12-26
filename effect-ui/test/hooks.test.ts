import Home01Icon from "@hugeicons/core-free-icons/Home01Icon";
import { Effect, Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html, HtmlServer } from "effect/ui/html";
import { expect, it } from "vitest";

import { Bar, DocumentColumn, Screen, SettingsPanel, TextField } from "../src/folio.ts";
import { Frame } from "../src/frame.ts";
import { Kbd } from "../src/hotkeys.ts";
import { Ledger } from "../src/ledger.ts";
import { Omnibar } from "../src/omnibar.ts";
import { SectionTabs } from "../src/section-tabs.ts";
import { Sidebar, SidebarLabel } from "../src/sidebar.ts";

// The blocks draw no look of their own: an app styles them through these classes and attributes,
// so every class they set is a `ui-*` part, and each state an app's CSS keys on is an attribute.

const Message = UiSchema.TaggedEnum({ Noop: {} });
const noop = Message.Noop();

const Blocks = Html.component({ name: "Blocks", model: Schema.Null, message: Message }).make({
  init: () => null,
  update: { Noop: ($) => $.model },
  view: (h) =>
    h.div.children(
      Sidebar(h, {
        brand: "Studio",
        navLabel: "Sections",
        home: h.a.attr("href", "/").children(SidebarLabel(h, Home01Icon, "Home")),
        groups: [{ label: "Work", href: "/work", isCurrent: true, items: [] }],
        footer: "Footer",
        isRailCollapsed: true,
        isRailSettling: false,
        toggleLabel: "Expand",
        onToggleRail: noop,
        onLeaveRail: noop,
        drawer: { open: false, title: "Menu", closeLabel: "Close", onOpen: noop, onClose: noop },
      }),
      Ledger(h, {
        label: "Files",
        columns: [
          { id: "name", heading: "Name", cell: (row: string) => row, isRowHeader: true },
          { id: "size", heading: "Size", cell: () => "1", sortKey: "size", align: "end" },
        ],
        rows: ["a"],
        rowId: (row) => row,
        sort: { column: "size", descending: true },
        sortTo: { message: () => noop },
        className: "mine",
      }),
      Screen(h, {
        formId: "post",
        label: "Edit post",
        onSubmit: noop,
        isBusy: false,
        bar: Bar(h, {
          back: { href: "/", label: "Posts" },
          history: { state: { past: [], future: [], group: "" }, onUndo: noop, onRedo: noop },
          isDirty: true,
          isBusy: true,
          save: { formId: "post", label: "Save", isSaving: true, isNew: false, shortcut: "Mod+S" },
        }),
        document: DocumentColumn(h, [
          TextField(h, {
            id: "json",
            label: "Data",
            value: "{}",
            onInput: () => noop,
            isMono: true,
          }),
        ]),
        settings: SettingsPanel(h, {
          id: "details",
          title: "Details",
          onClose: noop,
          children: [],
        }),
        phoneBar: null,
      }),
      Kbd(h, ["Ctrl", "K"]),
      SectionTabs(h, {
        label: "Results",
        current: "posts",
        links: [{ id: "posts", label: "Posts", href: "/posts" }],
      }),
      SectionTabs(h, {
        label: "View",
        current: "list",
        buttons: [
          { id: "grid", label: "Grid", onSelect: noop },
          { id: "list", label: "List", onSelect: noop },
        ],
      }),
      Frame(h, {
        title: "Posts",
        onOpenNavigation: noop,
        search: "Search",
        content: h.p.children("Page"),
      }),
    ),
});

const classesOf = (html: string) =>
  [...html.matchAll(/\sclass="([^"]*)"/gu)].flatMap((match) => match[1]?.split(" ") ?? []);

it("gives every part a ui-* class and nothing else, beside the app's own", async () => {
  const blocks = await Effect.runPromise(HtmlServer.renderToHtml(Blocks, {}));
  const omnibar = await Effect.runPromise(
    HtmlServer.renderToHtml(Omnibar, {
      id: "omni",
      placeholder: "Search",
      page: {
        scope: "Posts",
        placeholder: "Search posts",
        text: "",
        filters: [{ key: "a", label: "A" }],
        conditions: [],
        submits: true,
      },
      index: [],
      results: [],
      searching: false,
      big: true,
    }),
  );
  const classes = classesOf(blocks.html + omnibar.html);
  expect(classes.length).toBeGreaterThan(40);
  expect(classes.filter((name) => !name.startsWith("ui-") && name !== "mine")).toEqual([]);
});

it("carries the state an app's CSS keys on as attributes", async () => {
  const { html } = await Effect.runPromise(HtmlServer.renderToHtml(Blocks, {}));
  expect(html).toMatch(/<a class="ui-section-tab" href="\/posts" aria-current="page"/u);
  expect(html).toMatch(/<button class="ui-section-tab"[^>]*aria-pressed="false"[^>]*>Grid/u);
  expect(html).toMatch(/<button class="ui-section-tab"[^>]*aria-pressed="true"[^>]*>List/u);
  expect(html).toMatch(/<aside class="ui-side" data-rail>/u);
  expect(html).toMatch(/<a class="ui-side-heading" href="\/work" aria-current="page"/u);
  expect(html).toMatch(
    /<th class="ui-ledger-heading"[^>]* aria-sort="descending" data-align="end"/u,
  );
  expect(html).toMatch(/<th scope="row" class="ui-ledger-cell" data-align="start"/u);
  expect(html).toMatch(/<div class="ui-ledger mine"/u);
  expect(html).toMatch(/<button class="ui-folio-tool ui-folio-save"[^>]* data-saving[ >]/u);
  expect(html).toMatch(/<input class="ui-folio-input"[^>]* data-mono[ >]/u);
  expect(html).toMatch(/<fieldset class="ui-folio-body" data-settings>/u);
  expect(html).toMatch(
    /<kbd class="ui-kbd" data-tone="muted"><kbd class="ui-kbd-key" data-key="Ctrl">Ctrl<\/kbd><kbd class="ui-kbd-key" data-key="K">K</u,
  );
});
