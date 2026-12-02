import { Effect } from "effect";
import type { Scope } from "effect";
import { HtmlCommand } from "effect/ui/html";
import { Story } from "effect/ui/testing";
import { describe, expect, it } from "vitest";

import { Omnibar, OmnibarEvents, OmnibarMessage } from "../src/omnibar.ts";
import type { OmnibarProps, PageSearch } from "../src/omnibar.ts";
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
        s.send(VellumMessage.ClickedBlock({ start: 7, end: 19 }));
        s.resolve(HtmlCommand.Focus, { found: true });
        expect(s.model.open?.text).toBe("first\nsecond");
        s.send(VellumMessage.UpdatedSelection({ start: 7, end: 9 }));
        s.send(VellumMessage.ClickedKind({ kind: "list" }));
        s.emitted(VellumEvents.Changed({ markdown: "intro\n\nfirst\n\n- second" }));
        s.resolve(HtmlCommand.Focus, { found: true });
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
});
