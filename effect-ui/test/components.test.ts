import { Effect, Option, Schema } from "effect";
import type { Scope } from "effect";
import { UiSchema } from "effect/ui";
import { Html, HtmlCommand } from "effect/ui/html";
import { HtmlLocator, HtmlPlay, HtmlScene } from "effect/ui/html/testing";
import { Locator, Story, TestHost } from "effect/ui/testing";
import { describe, expect, it } from "vitest";

import * as History from "../src/history.ts";
import { Omnibar, OmnibarEvents, OmnibarMessage } from "../src/omnibar.ts";
import type { OmnibarProps, PageSearch, Result } from "../src/omnibar.ts";
import { CommandPalette, CommandPaletteEvents, CommandPaletteMessage } from "../src/palette.ts";
import type { CommandPaletteProps } from "../src/palette.ts";
import type { IconData } from "../src/parts.ts";
import { SettingRow, SettingsWindow } from "../src/settings.ts";
import { Vellum, VellumEvents, VellumMessage, allKinds } from "../src/vellum.ts";

const page: PageSearch = {
  scope: "Posts",
  placeholder: "Search posts",
  text: "cats rating:e",
  filters: [],
  conditions: [
    {
      key: "rating",
      label: "Rating",
      options: [
        { value: "e", label: "Explicit", selected: false },
        { value: "s", label: "Safe", selected: false },
      ],
    },
  ],
  submits: true,
};

const omnibar = (props: Partial<OmnibarProps>): OmnibarProps => ({
  id: "omni",
  placeholder: "Search everything",
  page: null,
  index: [],
  results: [],
  searching: false,
  big: false,
  ...props,
});

/** Runs a test in a Scope, which `Story.make` needs; closing it checks nothing is left over. */
const run = (test: Effect.Effect<void, never, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(test));

describe("Omnibar", () => {
  it("turns a typed condition into a filter on Space, keeping the words before it", () =>
    run(
      Effect.gen(function* () {
        const s = yield* Story.make(Omnibar, omnibar({ page }));
        s.send(OmnibarMessage.PressedKey({ key: " " }));
        expect(() =>
          s.emitted(OmnibarEvents.PickedCondition({ key: "rating", value: "e", text: "cats " })),
        ).not.toThrow();
      }),
    ));

  it("asks for records on Enter after the scope is dropped", () =>
    run(
      Effect.gen(function* () {
        const s = yield* Story.make(Omnibar, omnibar({ page }));
        // Backspace in the empty field drops the page's scope; the text is the global query.
        s.given((model) => ({ ...model, global: true }));
        s.send(OmnibarMessage.UpdatedText({ text: "fox" }));
        s.send(OmnibarMessage.PressedKey({ key: "Enter" }));
        s.emitted(OmnibarEvents.SearchedRecords({ query: "fox" }));
        expect(s.model.searched).toBe("fox");
      }),
    ));

  const result = (key: string, title: string, kind: Result["kind"] = "action"): Result => ({
    key,
    kind,
    title,
    meta: "",
    href: `/${key}`,
    thumb: null,
    pills: [],
  });
  const index = [result("posts/new", "New post"), result("tags/new", "New tag")];
  const search = HtmlLocator.role("combobox", { name: "Search everything" });
  const row = (name: RegExp) => HtmlLocator.role("option", { name });

  it("moves from the row that reads as highlighted, and runs the one it lands on", () =>
    run(
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(Omnibar, omnibar({ index }));
        expect(() =>
          s
            .focus(search)
            .type(search, "new")
            // With text typed, the first row reads as highlighted before any arrow is pressed.
            .expect(row(/Search records/u))
            .toHaveAttribute("aria-selected", "true")
            .keydown(search, "ArrowDown")
            .expect(row(/New post/u))
            .toHaveAttribute("aria-selected", "true")
            // The arrow keeps the row it lands on in view.
            .resolve(HtmlCommand.ScrollIntoView, { found: true })
            .keydown(search, "Enter")
            .emitted(OmnibarEvents.Navigated({ href: "/posts/new", isNewTab: false })),
        ).not.toThrow();
      }),
    ));

  it("goes nowhere on Enter in an empty bar, or while an input method composes", () =>
    run(
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(Omnibar, omnibar({ index }));
        // The actions are listed, none highlighted. An event here would fail the Scene's end.
        expect(() =>
          s
            .focus(search)
            .expect(row(/New post/u))
            .toHaveAttribute("aria-selected", "false")
            .keydown(search, "Enter")
            .type(search, "new")
            // Enter that confirms composed text is the input method's, not the omnibar's.
            .keydown(search, "Enter", { composing: true })
            .expectIgnored(),
        ).not.toThrow();
      }),
    ));

  it("picks the first match on Enter in an app without record sources", () =>
    run(
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(Omnibar, omnibar({ index, records: false }));
        expect(() =>
          s
            .focus(search)
            .type(search, "tag")
            .expect(HtmlLocator.role("option"))
            .toHaveCount(1)
            .expect(row(/New tag/u))
            .toHaveAttribute("aria-selected", "true")
            .keydown(search, "Enter")
            .emitted(OmnibarEvents.Navigated({ href: "/tags/new", isNewTab: false })),
        ).not.toThrow();
      }),
    ));

  it("lists the app's suggestions on an empty bar, each under its label, in place of actions", () =>
    run(
      Effect.gen(function* () {
        const suggestions = [
          { label: "Open tabs", items: [result("posts?tab=2", "Posts", "page")] },
          { label: "Sections", items: [result("references", "References", "page")] },
        ];
        const s = yield* HtmlScene.make(Omnibar, omnibar({ index, suggestions, big: true }));
        expect(() =>
          s
            .expect(HtmlLocator.role("option"))
            .toHaveCount(2)
            .expect(Locator.attr("id", "omni-item-0"))
            .toHaveText(/Posts/u)
            .expect(Locator.text("Open tabs"))
            .toExist()
            .expect(Locator.text("Sections"))
            .toExist()
            .expect(row(/New post/u))
            .toBeAbsent()
            // Typed text searches the index, as before.
            .type(search, "new")
            .expect(row(/New post/u))
            .toExist()
            .expect(row(/References/u))
            .toBeAbsent()
            .type(search, "")
            .click(row(/References/u))
            .emitted(OmnibarEvents.Navigated({ href: "/references", isNewTab: false })),
        ).not.toThrow();
      }),
    ));

  it("focuses on / only while its shortcut is on", () =>
    run(
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(Omnibar, omnibar({ shortcut: false }));
        // Nothing listens for the key, so another omnibar on the page gets it.
        expect(() => s.fireDocument("keydown", { key: "/" })).toThrow(/listen/u);
        expect(() =>
          s
            .expect(Locator.attr("title", "Press / to search"))
            .toBeAbsent()
            .props((props) => ({ ...props, shortcut: true }))
            .expect(Locator.attr("title", "Press / to search"))
            .toExist()
            .fireDocument("keydown", { key: "/" })
            .resolve(HtmlCommand.Focus, { found: true })
            .expect(search)
            .toHaveAttribute("aria-expanded", "true"),
        ).not.toThrow();
      }),
    ));
});

describe("Omnibar for a palette", () => {
  const result = (key: string, title: string): Result => ({
    key,
    kind: "page",
    title,
    meta: "",
    href: `/${key}`,
    thumb: null,
    pills: [],
  });
  const index = [result("posts", "Posts"), result("pools", "Pools")];
  const search = HtmlLocator.role("combobox", { name: "Search everything" });
  const row = (name: RegExp) => HtmlLocator.role("option", { name });

  it("asks live sources on each change and shows their results without an Enter", () =>
    run(
      Effect.gen(function* () {
        const results = [
          { source: "tags", label: "Tags", query: "fox", items: [result("tags/fox", "fox")] },
        ];
        const s = yield* HtmlScene.make(
          Omnibar,
          omnibar({ index, results, live: true, big: true }),
        );
        expect(() =>
          s
            .focus(search)
            .type(search, "fox")
            .emitted(OmnibarEvents.SearchedRecords({ query: "fox" }))
            .expect(row(/Search records/u))
            .toBeAbsent()
            .expect(row(/^fox/u))
            .toExist(),
        ).not.toThrow();
      }),
    ));

  it("reports ⌘Enter as a new tab, and plain Enter as not", () =>
    run(
      Effect.gen(function* () {
        const s = yield* Story.make(Omnibar, omnibar({ index, records: false }));
        s.send(OmnibarMessage.UpdatedText({ text: "pools" }));
        s.send(OmnibarMessage.PressedKey({ key: "Enter", isNewTab: true }));
        expect(() =>
          s.emitted(OmnibarEvents.Navigated({ href: "/pools", isNewTab: true })),
        ).not.toThrow();
        s.send(OmnibarMessage.UpdatedText({ text: "posts" }));
        s.send(OmnibarMessage.PressedKey({ key: "Enter" }));
        expect(() =>
          s.emitted(OmnibarEvents.Navigated({ href: "/posts", isNewTab: false })),
        ).not.toThrow();
      }),
    ));

  it("opens the search page on Enter, unless one row alone matches and nothing is searching", () =>
    run(
      Effect.gen(function* () {
        const props = omnibar({ index, records: false, seeAll: "Search everything" });
        const s = yield* Story.make(Omnibar, props);
        // "po" matches both pages, so Enter shows every match.
        s.send(OmnibarMessage.UpdatedText({ text: "po" }));
        s.send(OmnibarMessage.PressedKey({ key: "Enter" }));
        expect(() =>
          s.emitted(OmnibarEvents.SearchedAll({ query: "po", isNewTab: false })),
        ).not.toThrow();
        // "pools" matches one, which Enter opens.
        s.send(OmnibarMessage.UpdatedText({ text: "pools" }));
        s.send(OmnibarMessage.PressedKey({ key: "Enter" }));
        expect(() =>
          s.emitted(OmnibarEvents.Navigated({ href: "/pools", isNewTab: false })),
        ).not.toThrow();
        // While record sources still search, one match may not stay the only one.
        const busy = yield* Story.make(Omnibar, { ...props, searching: true });
        busy.send(OmnibarMessage.UpdatedText({ text: "pools" }));
        busy.send(OmnibarMessage.PressedKey({ key: "Enter", isNewTab: true }));
        expect(() =>
          busy.emitted(OmnibarEvents.SearchedAll({ query: "pools", isNewTab: true })),
        ).not.toThrow();
      }),
    ));

  it("shows the app's words in place of the English, and the English for any left out", () =>
    run(
      Effect.gen(function* () {
        const props = omnibar({ index, records: false, big: true });
        const english = yield* HtmlScene.make(Omnibar, props);
        expect(() =>
          english
            .type(search, "fox")
            .expect(Locator.text("Nothing found."))
            .toExist()
            .props((current) => ({ ...current, seeAll: "Search everything" }))
            .expect(row(/^Search everything for “fox”/u))
            .toExist(),
        ).not.toThrow();
        const spanish = yield* HtmlScene.make(Omnibar, {
          ...props,
          labels: {
            searchEverything: "Buscar en todo",
            seeAllFor: "{seeAll}: «{text}»",
            nothingFound: "No hay resultados.",
          },
        });
        const buscar = HtmlLocator.role("combobox", { name: "Buscar en todo" });
        expect(() =>
          spanish
            .expect(search)
            .toBeAbsent()
            .type(buscar, "fox")
            .expect(Locator.text("No hay resultados."))
            .toExist()
            .expect(Locator.text("Nothing found."))
            .toBeAbsent()
            .props((current) => ({ ...current, seeAll: "Buscar en todo" }))
            .expect(row(/^Buscar en todo: «fox»/u))
            .toExist()
            // A label left out keeps its English.
            .expect(Locator.attr("title", "Press / to search"))
            .toExist(),
        ).not.toThrow();
      }),
    ));

  it("leaves Escape to the dialog around a big bar", () =>
    run(
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(Omnibar, omnibar({ index, big: true }));
        // A handled Escape would be prevented, and the dialog would never see it.
        expect(() => s.focus(search).keydown(search, "Escape").expectIgnored()).not.toThrow();
      }),
    ));
});

describe("CommandPalette", () => {
  const props = (open: boolean): CommandPaletteProps => ({
    id: "palette",
    open,
    placeholder: "Search",
    index: [],
    results: [],
    searching: false,
  });

  it("opens on / and ⌘K, and ⌘K closes it again", () =>
    run(
      Effect.gen(function* () {
        const closed = yield* HtmlScene.make(CommandPalette, props(false));
        expect(() =>
          closed
            .fireDocument("keydown", { key: "/" })
            .emitted(CommandPaletteEvents.RequestedOpen())
            .fireDocument("keydown", { key: "k", meta: true })
            .emitted(CommandPaletteEvents.RequestedOpen()),
        ).not.toThrow();
        const open = yield* Story.make(CommandPalette, props(true));
        open.send(CommandPaletteMessage.PressedShortcut());
        open.emitted(CommandPaletteEvents.RequestedClose());
        // / types into the open palette's field rather than toggling it.
        open.send(CommandPaletteMessage.PressedSlash());
        expect(open.model).toEqual({});
      }),
    ));
});

const BodyMessage = UiSchema.TaggedEnum({
  Changed: { markdown: Schema.String, typing: Schema.optional(History.Typing) },
  PressedUndo: {},
});

/** A page that owns a Markdown body and its undo history. */
const BodyPage = Html.component({
  name: "BodyPage",
  props: Schema.Struct({ markdown: Schema.String }),
  model: Schema.Struct({ markdown: Schema.String, history: History.History(Schema.String) }),
  message: BodyMessage,
}).make({
  init: ({ props }) => ({ markdown: props.markdown, history: History.empty }),
  update: {
    Changed: ($, { markdown, typing }) => ({
      markdown,
      history: History.record($.model.history, $.model.markdown, true, typing),
    }),
    PressedUndo: ($) =>
      Option.match(History.travel($.model.history, $.model.markdown, "back"), {
        onNone: () => $.model,
        onSome: ({ history, target }) => ({ markdown: target, history }),
      }),
  },
  view: (h, model) =>
    h.div.children(
      h.button.on("click", BodyMessage.PressedUndo()).children("Undo"),
      h.output.children(JSON.stringify(model.markdown)),
      Vellum(h, {
        props: {
          id: "body",
          label: "Body",
          markdown: model.markdown,
          kinds: allKinds,
          error: null,
        },
        onEmit: { Changed: (event) => BodyMessage.Changed(event) },
      }),
    ),
});

describe("Vellum", () => {
  const props = {
    id: "body",
    label: "Body",
    markdown: "intro\n\nfirst\nsecond",
    kinds: allKinds,
    error: null,
  };

  it("converts the selected lines of the open block and reports the whole Markdown", () =>
    run(
      Effect.gen(function* () {
        const s = yield* Story.make(Vellum, props);
        s.send(VellumMessage.RequestedOpenBlock({ start: 7, end: 19 }));
        s.resolve(HtmlCommand.Focus, { found: true });
        expect(s.model.open?.text).toBe("first\nsecond");
        s.send(VellumMessage.UpdatedSelection({ start: 7, end: 9 }));
        s.send(VellumMessage.ClickedKind({ kind: "list" }));
        s.emitted(VellumEvents.Changed({ markdown: "intro\n\nfirst\n\n- second" }));
        s.resolve(HtmlCommand.Focus, { found: true });
      }),
    ));

  // Effect UI renders again whenever `update` returns another Model.
  it("keeps its Model when the browser reports the selection typing already set", () =>
    run(
      Effect.gen(function* () {
        const s = yield* Story.make(Vellum, props);
        s.send(VellumMessage.RequestedOpenBlock({ start: 7, end: 19 }));
        s.resolve(HtmlCommand.Focus, { found: true });
        s.send(VellumMessage.UpdatedSelection({ start: 3, end: 5 }));
        const { model } = s;
        s.send(VellumMessage.UpdatedSelection({ start: 3, end: 5 }));
        expect(s.model).toBe(model);
        s.send(VellumMessage.UpdatedSelection({ start: 3, end: 6 }));
        expect(s.model.selection).toEqual({ start: 3, end: 6 });
      }),
    ));

  it("reorders blocks while none is open", () =>
    run(
      Effect.gen(function* () {
        const s = yield* Story.make(Vellum, props);
        s.send(VellumMessage.Reordered({ from: 1, to: 0 }));
        expect(() =>
          s.emitted(VellumEvents.Changed({ markdown: "first\nsecond\n\nintro" })),
        ).not.toThrow();
      }),
    ));

  it("moves the open block with Up and Down, keeping it open and focus on the button", () =>
    run(
      Effect.gen(function* () {
        const s = yield* Story.make(Vellum, props);
        s.send(VellumMessage.RequestedOpenBlock({ start: 7, end: 19 }));
        s.resolve(HtmlCommand.Focus, { found: true });
        // It is last already: nothing to emit or focus.
        s.send(VellumMessage.ClickedMove({ by: 1 }));
        s.send(VellumMessage.ClickedMove({ by: -1 }));
        s.emitted(VellumEvents.Changed({ markdown: "first\nsecond\n\nintro" }));
        s.resolve(HtmlCommand.Focus, { found: true });
        expect(s.model.open).toEqual({ before: "", text: "first\nsecond", after: "\n\nintro" });
      }),
    ));

  it("marks the selection in the open block and selects the same words again", () =>
    run(
      Effect.gen(function* () {
        const s = yield* Story.make(Vellum, props);
        s.send(VellumMessage.RequestedOpenBlock({ start: 7, end: 19 }));
        s.resolve(HtmlCommand.Focus, { found: true });
        s.send(VellumMessage.UpdatedSelection({ start: 6, end: 12 }));
        s.send(VellumMessage.ClickedMark({ mark: "bold" }));
        s.emitted(VellumEvents.Changed({ markdown: "intro\n\nfirst\n**second**" }));
        s.resolve(HtmlCommand.Focus, { found: true });
        s.resolve(HtmlCommand.Select, { found: true });
        expect(s.model.selection).toEqual({ start: 8, end: 14 });
      }),
    ));

  it("gives a page's undo one step per word typed in any block, and one per other edit", () =>
    expect(
      run(
        Effect.gen(function* () {
          const play = yield* HtmlPlay.make(BodyPage, { markdown: "one\n\ntwo\n\nthree" });
          const button = (name: string) => HtmlLocator.role("button", { name });
          const open = (text: string) =>
            play.click(Locator.and(Locator.tag("p"), Locator.text(text)));
          const type = (value: string) =>
            play.fire(Locator.tag("textarea"), "input", {
              value,
              composing: false,
              inputType: "insertText",
              selectionStart: value.length,
              selectionEnd: value.length,
            });
          const undo = Effect.fnUntraced(function* (expected: string) {
            yield* play.click(button("Undo"));
            yield* play.expect(Locator.tag("output")).toHaveText(JSON.stringify(expected));
          });

          yield* open("two");
          yield* type("two x");
          yield* type("two x ");
          yield* type("two x y");
          yield* play.click(button("Move up"));
          yield* undo("one\n\ntwo x y\n\nthree");
          yield* undo("one\n\ntwo x \n\nthree");
          yield* undo("one\n\ntwo\n\nthree");

          // Another block is another step, in the middle of a word too.
          yield* open("two");
          yield* type("two!");
          yield* open("three");
          yield* type("three!");
          yield* undo("one\n\ntwo!\n\nthree");
        }).pipe(Effect.provide(TestHost.layer()), Effect.orDie),
      ),
    ).resolves.toBeUndefined());

  it("leaves an empty Text block out of the page's Markdown and undo until it has text", () =>
    expect(
      run(
        Effect.gen(function* () {
          // Saved bodies can end in a line end or have wide gaps, which a blank block keeps.
          const markdown = "one\n\n\ntwo\n";
          const play = yield* HtmlPlay.make(BodyPage, { markdown });
          const button = (name: string) => HtmlLocator.role("button", { name });
          const input = Locator.tag("textarea");
          const steps = (expected: string, past: number) =>
            Effect.gen(function* () {
              yield* play.expect(Locator.tag("output")).toHaveText(JSON.stringify(expected));
              expect(play.root.model()?.history.past).toHaveLength(past);
            });
          const add = Effect.gen(function* () {
            yield* play.click(button("Add block"));
            yield* play.click(HtmlLocator.role("menuitem", { name: "Text" }));
            yield* play.expect(input).toHaveValue("");
          });
          const type = (value: string) =>
            play.fire(input, "input", {
              value,
              composing: false,
              inputType: "insertText",
              selectionStart: value.length,
              selectionEnd: value.length,
            });

          yield* add;
          yield* play.click(button("Move up"));
          yield* play.expect(input).toHaveValue("");
          yield* play.click(button("Done"));
          yield* play.expect(input).toBeAbsent();
          yield* steps(markdown, 0);

          // Opening another block from a blank one opens the one clicked.
          yield* add;
          yield* play.click(button("Move up"));
          yield* play.click(Locator.and(Locator.tag("p"), Locator.text("two")));
          yield* play.expect(input).toHaveValue("two");
          yield* steps(markdown, 0);

          yield* add;
          yield* type("t");
          yield* type("three");
          yield* steps("one\n\n\ntwo\n\nthree", 1);
          // Emptied is one step, and closing what is left is none.
          yield* type("");
          yield* play.click(button("Done"));
          yield* steps("one\n\n\ntwo", 2);
          yield* play.click(button("Undo"));
          yield* steps("one\n\n\ntwo\n\nthree", 1);
          yield* play.click(button("Undo"));
          yield* steps(markdown, 0);
        }).pipe(Effect.provide(TestHost.layer()), Effect.orDie),
      ),
    ).resolves.toBeUndefined());

  it("offers every kind on an empty body, and one Add block menu on any other", () =>
    expect(
      run(
        Effect.gen(function* () {
          const play = yield* HtmlPlay.make(BodyPage, { markdown: "" });
          const button = (name: string) => HtmlLocator.role("button", { name });
          const body = (expected: string) =>
            play.expect(Locator.tag("output")).toHaveText(JSON.stringify(expected));

          yield* play.expect(button("Add block")).toBeAbsent();
          yield* play.click(button("Heading"));
          yield* body("");
          yield* play.expect(button("Block kind: Heading")).toExist();
          yield* play.expect(button("Heading")).toBeAbsent();
          yield* play.click(button("Add block"));
          yield* play.click(HtmlLocator.role("menuitem", { name: "Quote" }));
          yield* body("> ");
          yield* play.expect(button("Add block")).toHaveAttribute("aria-expanded", "false");
        }).pipe(Effect.provide(TestHost.layer()), Effect.orDie),
      ),
    ).resolves.toBeUndefined());

  // The list refuses two rows with one id, and a block's id comes from its text.
  it("draws equal blocks on both sides of an open one, with the controls the page picks", () =>
    run(
      Effect.gen(function* () {
        const markdown = "same\n\nmiddle\n\nsame";
        const toolbar = HtmlLocator.role("toolbar", { name: "Block" });
        const button = (name: string) => HtmlLocator.role("button", { name });
        const middle = Locator.and(Locator.tag("p"), Locator.text("middle"));
        const floating = yield* HtmlScene.make(Vellum, { ...props, markdown });
        expect(() =>
          floating
            .expect(toolbar)
            .toBeAbsent()
            .click(middle)
            .resolve(HtmlCommand.Focus, { found: true })
            .expect(toolbar)
            .toExist()
            .expect(button("Bold"))
            .toExist()
            .expect(button("Move up"))
            .toExist(),
        ).not.toThrow();
        const labelled = yield* HtmlScene.make(Vellum, {
          ...props,
          markdown,
          controls: "labelled",
        });
        expect(() =>
          labelled
            .click(middle)
            .resolve(HtmlCommand.Focus, { found: true })
            .expect(toolbar)
            .toHaveText(/MoveUpDownAddRemoveDoneTextHeading/u)
            .expect(button("Bold"))
            .toBeAbsent(),
        ).not.toThrow();
      }),
    ));

  it("opens a block when its link is clicked, instead of following the link", () =>
    run(
      Effect.gen(function* () {
        const markdown = "See [the docs](https://example.com/docs).";
        const s = yield* HtmlScene.make(Vellum, { ...props, markdown });
        // The link is drawn as an anchor that goes nowhere: the block around it is the control.
        expect(() =>
          s
            .expect(Locator.tag("a"))
            .toHaveText("the docs")
            .expect(Locator.tag("a"))
            .toHaveAttributes({ href: false, title: "https://example.com/docs" })
            .click(Locator.tag("a"))
            .resolve(HtmlCommand.Focus, { found: true })
            .expect(HtmlLocator.role("textbox", { name: "Block Markdown" }))
            .toHaveValue(markdown),
        ).not.toThrow();
      }),
    ));
});

describe("SettingsWindow", () => {
  const WindowMessage = UiSchema.TaggedEnum({
    Selected: { id: Schema.Literals(["look", "about"]) },
    Closed: {},
  });
  const icon: IconData = [["circle", { cx: 12, cy: 12, r: 8 }]];
  const Window = Html.component({
    name: "Window",
    model: Schema.Struct({ active: Schema.Literals(["look", "about"]), closed: Schema.Boolean }),
    message: WindowMessage,
  }).make({
    init: () => ({ active: "look" as const, closed: false }),
    update: {
      Selected: ($, { id }) => $.evolve({ active: id }),
      Closed: ($) => $.evolve({ closed: true }),
    },
    view: (h, model) =>
      SettingsWindow(h, {
        open: !model.closed,
        groups: [
          [{ id: "look", label: "Appearance", icon }],
          [{ id: "about", label: "About", icon }],
        ],
        active: model.active,
        onSelect: (id) => WindowMessage.Selected({ id }),
        onClose: () => WindowMessage.Closed(),
        children: [
          SettingRow(h, {
            label: model.active === "look" ? "Dark mode" : "Version",
            control: h.span.children("on"),
          }),
        ],
      }),
  });

  it("shows the picked section under its heading", () =>
    run(
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(Window, {});
        const section = (name: string) => HtmlLocator.role("region", { name });
        expect(() =>
          s
            .expect(section("Appearance"))
            .toHaveText(/Dark mode/u)
            .click(HtmlLocator.role("button", { name: "About" }))
            .expect(HtmlLocator.role("button", { name: "About" }))
            .toHaveAttribute("aria-current", "page")
            .expect(section("About"))
            .toHaveText(/Version/u)
            .expect(HtmlLocator.role("button", { name: "Close settings" }))
            .toExist(),
        ).not.toThrow();
      }),
    ));
});
