// @vitest-environment jsdom
// checkPattern presses keys on real elements, so its tests mount in a document.
import { Effect, Schema } from "effect";
import { UiSchema } from "effect/ui";
import { BrowserHost, Html } from "effect/ui/html";
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing";
import { Locator, TestHost } from "effect/ui/testing";
import { afterEach, expect, it, vi } from "vitest";

import type { ChromeTabsConfig } from "../src/chrome-tabs.ts";
import { ChromeTabs } from "../src/chrome-tabs.ts";
import { patternProblems } from "./support/pattern.ts";

afterEach(() => {
  document.body.replaceChildren();
});

const Target = Schema.Struct({
  group: Schema.String,
  fromKeyboard: Schema.Boolean,
  whole: Schema.optional(Schema.Boolean),
});
const Message = UiSchema.TaggedEnum({
  Selected: { id: Schema.String },
  List: { open: Schema.Boolean },
  Menu: Target.fields,
  Closed: {},
  Rename: {},
  Typed: { draft: Schema.String },
  Saved: {},
  Canceled: {},
  Dropped: { name: Schema.String },
});
const Shell = Html.component({
  name: "Shell",
  props: Schema.Struct({ editable: Schema.Boolean, folded: Schema.optionalKey(Schema.Boolean) }),
  model: Schema.Struct({
    active: Schema.String,
    open: Schema.Boolean,
    target: Schema.NullOr(Target),
    name: Schema.String,
    draft: Schema.NullOr(Schema.String),
  }),
  message: Message,
}).make({
  init: () => ({ active: "a", open: false, target: null, name: "Inicio", draft: null }),
  update: {
    Selected: ($, { id }) => $.evolve({ active: id, open: false }),
    List: ($, { open }) => $.evolve({ open }),
    Menu: ($, target) => $.evolve({ target, open: false }),
    Closed: ($) => $.evolve({ target: null }),
    Rename: ($) => $.evolve({ draft: $.model.name, target: null }),
    Typed: ($, { draft }) => $.evolve({ draft }),
    Saved: ($) => $.evolve({ name: $.model.draft ?? $.model.name, draft: null }),
    Canceled: ($) => $.evolve({ draft: null }),
    Dropped: ($, { name }) => $.evolve({ name }),
  },
  view: (h, model) => {
    const base: ChromeTabsConfig<typeof Message.Type> = {
      active: model.active,
      entries: [
        {
          id: "a",
          focus: "1",
          name: model.name,
          pages: [{ id: "1", label: "Uno" }],
          onClose: Message.Closed(),
          panel: () => h.div.children("Primero"),
        },
        {
          id: "b",
          focus: "3",
          collection: h.props.folded
            ? { name: "Diseño", label: "Abrir Diseño", collapsed: true, onToggle: Message.Closed() }
            : undefined,
          pages: [
            { id: "2", label: "Dos" },
            { id: "3", label: "Tres" },
          ],
          onClose: Message.Closed(),
          panel: () => h.div.children("Segundo"),
        },
      ],
      labels: {
        tabs: "Pestañas",
        locked: "Bloqueada",
        unsplit: (name) => `Separar ${name}`,
        close: (name) => `Cerrar ${name}`,
        closeNamed: (name) => `Quitar ${name}`,
        closeTitle: "Cerrar",
      },
      onSelect: (id) => Message.Selected({ id }),
      onFocus: () => Message.Closed(),
      onUnsplit: () => Message.Closed(),
      newTab: { label: "Nueva", title: "Nueva", message: Message.Closed(), disabled: false },
      list: {
        label: "Todas",
        title: "Todas",
        open: model.open,
        onOpen: Message.List({ open: true }),
        onClose: Message.List({ open: false }),
        onPick: (id) => Message.Selected({ id }),
        onMove: () => Message.Closed(),
      },
    };
    if (!h.props.editable) {
      return ChromeTabs(h, base);
    }
    return ChromeTabs(h, {
      ...base,
      list: {
        ...base.list,
        collectionActions: (name) => `Gestionar ${name}`,
        search: {
          label: "Buscar",
          clear: "Borrar",
          empty: "Sin resultados",
          query: "Tres",
          matches: new Set(["b"]),
          onInput: () => Message.Closed(),
        },
      },
      drag: {
        types: { tab: "text/tab", group: "text/group", section: "text/section" },
        dragging: { group: null },
        sectionDrop: true,
        hint: null,
        onStart: () => Message.Closed(),
        onEnd: Message.Closed(),
        onHover: () => Message.Closed(),
        onLeave: () => Message.Closed(),
        onDrop: ({ section, beside, after }) =>
          Message.Dropped({ name: `${section}:${beside}:${after}` }),
      },
      menu: {
        target: model.target,
        items: [
          { value: "rename", label: "Renombrar", disabled: false, message: Message.Rename() },
          { value: "close", label: "Cerrar", disabled: false, message: Message.Closed() },
        ],
        showKeys: false,
        onOpen: (group, fromKeyboard) => Message.Menu({ group, fromKeyboard }),
        onOpenCollection: (group) => Message.Menu({ group, whole: true, fromKeyboard: false }),
        onClose: Message.Closed(),
      },
      rename: {
        label: "Nombre",
        editing: model.draft === null ? null : { group: "a", draft: model.draft },
        maxLength: 60,
        onInput: (draft) => Message.Typed({ draft }),
        onSave: () => Message.Saved(),
        onCancel: Message.Canceled(),
      },
    });
  },
});

const home = HtmlLocator.role("tab", { name: "Inicio" });
it("accepts external drops beside a tab or at the end of the strip", () =>
  expect(
    Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const play = yield* HtmlPlay.make(Shell, { editable: true });
          const data = { "text/section": "docs" };
          yield* play.drop(home, { data, x: 10, width: 100 });
          const before = HtmlLocator.role("tab", { name: "docs:a:false" });
          yield* play.drop(before, { data, x: 60, width: 100 });
          yield* play.expect(HtmlLocator.role("tab", { name: "docs:a:true" })).toExist();
          yield* play.drop(HtmlLocator.role("button", { name: "Nueva" }), { data });
          yield* play.expect(HtmlLocator.role("tab", { name: "docs:null:true" })).toExist();
        }).pipe(Effect.provide(TestHost.layer())),
      ),
    ),
  ).resolves.toBeUndefined());

it("selects an entire split view from the list without a context menu or drag handlers", () =>
  expect(
    Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const play = yield* HtmlPlay.make(Shell, { editable: false });
          yield* play.expect(home).toHaveAttribute("title", "Inicio\nUno");
          yield* play.expect(home).toHaveAttribute("aria-selected", "true");
          yield* play.expect(HtmlLocator.role("button", { name: "Separar Dos · Tres" })).toExist();
          yield* play.click(HtmlLocator.role("button", { name: "Todas" }));
          yield* play
            .expect(HtmlLocator.role("button", { name: "Inicio" }))
            .toHaveAttribute("aria-current", "page");
          yield* play.click(HtmlLocator.role("button", { name: "Dos · Tres" }));
          yield* play.expect(home).toHaveAttribute("aria-selected", "false");
          yield* play
            .expect(HtmlLocator.role("button", { name: "Todas" }))
            .toHaveAttribute("aria-expanded", "false");
          yield* play.click(home);
          yield* play.expect(home).toHaveAttribute("aria-selected", "true");
        }).pipe(Effect.provide(TestHost.layer())),
      ),
    ),
  ).resolves.toBeUndefined());

it("opens the menu with either keyboard command, cancels with Escape and saves with Enter", () =>
  expect(
    Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const play = yield* HtmlPlay.make(Shell, { editable: true });
          const rename = HtmlLocator.role("menuitem", { name: "Renombrar" });
          const input = HtmlLocator.role("textbox", { name: "Nombre" });
          yield* play.keydown(home, "ContextMenu");
          yield* play.expect(HtmlLocator.role("menu", { name: "Inicio" })).toExist();
          yield* play.click(rename);
          yield* play.expect(input).toHaveValue("Inicio");
          yield* play.type(input, "Otro");
          yield* play.keydown(input, "Escape");
          yield* play.keydown(home, "F10", { shift: true });
          yield* play.click(rename);
          yield* play.expect(input).toHaveValue("Inicio");
          yield* play.type(input, "Casa");
          yield* play.keydown(input, "Enter");
          yield* play
            .expect(HtmlLocator.role("tab", { name: "Casa" }))
            .toHaveAttribute("title", "Casa\nUno");
          yield* play.keydown(Locator.attr("title", "Dos · Tres"), "ContextMenu");
          yield* play.expect(HtmlLocator.role("menu", { name: "Dos · Tres" })).toExist();
        }).pipe(Effect.provide(TestHost.layer())),
      ),
    ),
  ).resolves.toBeUndefined());

it("opens a folded group's menu without selecting its hidden tab", () =>
  expect(
    Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const play = yield* HtmlPlay.make(Shell, { editable: true, folded: true });
          const group = HtmlLocator.role("button", { name: "Abrir Diseño" });
          yield* play.keydown(group, "F10", { shift: true });
          yield* play.expect(HtmlLocator.role("menu", { name: "Diseño" })).toExist();
          yield* play.keydown(HtmlLocator.role("menu", { name: "Diseño" }), "Escape");
          yield* play.expect(HtmlLocator.role("menu")).toBeAbsent();
          yield* play.click(HtmlLocator.role("button", { name: "Todas" }));
          yield* play.click(HtmlLocator.role("button", { name: "Gestionar Diseño" }));
          yield* play.expect(HtmlLocator.role("menu", { name: "Diseño" })).toExist();
          yield* play.expect(group).toHaveAttribute("aria-expanded", "false");
          yield* play.expect(home).toHaveAttribute("aria-selected", "true");
        }).pipe(Effect.provide(TestHost.layer())),
      ),
    ),
  ).resolves.toBeUndefined());

it("starts a fresh search on each keyboard opening of the tab menu", () =>
  expect(
    Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const play = yield* HtmlPlay.make(Shell, { editable: true });
          const menu = HtmlLocator.role("menu", { name: "Inicio" });
          const rename = HtmlLocator.role("menuitem", { name: "Renombrar" });
          const close = HtmlLocator.role("menuitem", { name: "Cerrar" });
          yield* play.keydown(home, "ContextMenu");
          yield* play.keydown(menu, "r");
          yield* play.expect(rename).toHaveAttribute("data-highlighted", "");
          yield* play.keydown(rename, "Escape");
          yield* play.keydown(home, "F10", { shift: true });
          yield* play.keydown(menu, "c");
          yield* play.expect(close).toHaveAttribute("data-highlighted", "");
        }).pipe(Effect.provide(TestHost.layer())),
      ),
    ),
  ).resolves.toBeUndefined());

it("picks the first matching tab with Enter without filtering the strip", () =>
  expect(
    Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const play = yield* HtmlPlay.make(Shell, { editable: true });
          yield* play.click(HtmlLocator.role("button", { name: "Todas" }));
          yield* play.expect(home).toHaveAttribute("aria-selected", "true");
          yield* play.keydown(HtmlLocator.role("searchbox", { name: "Buscar" }), "Enter");
          yield* play
            .expect(Locator.attr("title", "Dos · Tres"))
            .toHaveAttribute("aria-selected", "true");
        }).pipe(Effect.provide(TestHost.layer())),
      ),
    ),
  ).resolves.toBeUndefined());

it("keeps the page's text unselectable while a finger holds a tab, and no longer", () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        yield* BrowserHost.mountEffect(Shell, { editable: true }, document.body);
        const held = () =>
          document.documentElement.style.getPropertyValue("-webkit-user-select") === "none";
        const touch = (selector: string, type: string) =>
          document.querySelector(selector)?.dispatchEvent(new TouchEvent(type, { bubbles: true }));
        touch(".ui-strip-close", "touchstart");
        expect(held()).toBe(false);
        touch(".ui-strip-tab span", "touchstart");
        expect(held()).toBe(true);
        touch(".ui-strip-tab span", "touchend");
        yield* Effect.promise(() => vi.waitFor(() => expect(held()).toBe(false)));
      }),
    ),
  ));

it.each([
  { menu: "with", editable: true },
  { menu: "without", editable: false },
])("follows the tabs pattern $menu a context menu, but for its close buttons", ({ editable }) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        yield* BrowserHost.mountEffect(Shell, { editable }, document.body);
        const problems = yield* Effect.promise(() => patternProblems(".ui-tabs-root", "tabs"));
        // The close buttons sit in the strip beside their tabs, which the pattern has no room for.
        expect(problems).toEqual([
          expect.stringContaining("is a button inside a tablist"),
          expect.stringContaining("tab stops"),
        ]);
      }),
    ),
  ),
);
