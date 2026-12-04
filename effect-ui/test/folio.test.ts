import { Effect, Option, Schema } from "effect";
import { Command, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing";
import { describe, expect, it } from "vitest";

import {
  DocumentColumn,
  FieldSection,
  History,
  SaveState,
  TitleField,
  Validated,
  revalidate,
  validate,
} from "../src/folio.ts";

/** Types `values` into one field in turn, as each keystroke's Message records it. */
const typed = (start: History.History<string>, before: string, values: ReadonlyArray<string>) =>
  values.reduce(
    ({ history, current }, value) => ({
      history: History.record(history, current, true, { key: "title", value }),
      current: value,
    }),
    { history: start, current: before },
  );

describe("History", () => {
  it("takes one undo step per typed word, and the step restores the text before the word", () => {
    const { history, current } = typed(History.empty, "", ["H", "He", "Hey", "Hey ", "Hey y"]);
    // "Hey" and its space are one step; "y" after the space starts the next.
    expect(history.past).toEqual(["", "Hey "]);
    const back = Option.getOrThrow(History.travel(history, current, "back"));
    expect(back.target).toBe("Hey ");
    const again = Option.getOrThrow(History.travel(back.history, back.target, "back"));
    expect(again.target).toBe("");
    const forward = Option.getOrThrow(History.travel(again.history, again.target, "forward"));
    expect(forward.target).toBe("Hey ");
  });

  it("starts a new step for another field, and an edit after an undo drops the redo", () => {
    const first = typed(History.empty, "", ["a", "ab"]);
    const other = History.record(first.history, first.current, true, { key: "lead", value: "x" });
    expect(other.past).toEqual(["", "ab"]);
    const back = Option.getOrThrow(History.travel(other, "x", "back"));
    expect(back.history.future).toEqual(["x"]);
    const edited = History.record(back.history, back.target, true, undefined);
    expect(edited.future).toEqual([]);
    expect(History.travel(edited, "y", "forward")).toEqual(Option.none());
  });
});

describe("validate", () => {
  const Request = Schema.Struct({
    name: Schema.String.check(Schema.isNonEmpty({ message: "Enter a name" })),
    tags: Schema.Array(Schema.String.check(Schema.isNonEmpty({ message: "Name every tag" }))),
  });

  it("keys errors by the first path segment, keeping the first message per field", () => {
    const result = validate(Request)({ name: "", tags: ["ok", "", ""] });
    expect(result).toEqual(
      Validated.Invalid({ fieldErrors: { name: "Enter a name", tags: "Name every tag" } }),
    );
  });

  it("re-validates a refused save as the fields are fixed, leaving a running one alone", () => {
    const refused = SaveState.Invalid({ fieldErrors: { name: "Enter a name" } });
    const check = validate(Request);
    expect(revalidate(refused, () => check({ name: "Ada", tags: [] }))).toEqual(SaveState.Idle());
    expect(revalidate(refused, () => check({ name: "", tags: [] }))).toEqual(refused);
    expect(revalidate(SaveState.Saving(), () => check({ name: "", tags: [] }))).toEqual(
      SaveState.Saving(),
    );
  });
});

describe("the document", () => {
  const TagsMessage = UiSchema.TaggedEnum({ ClickedSuggest: {}, CompletedSuggestTags: {} });
  class SuggestTags extends Command.Service<SuggestTags>()("test/SuggestTags", {
    args: {},
    success: TagsMessage,
  }) {}
  /** A child that runs a Command, so placing it requires `SuggestTags`. */
  const Tags = Html.component({ name: "Tags", model: Schema.Null, message: TagsMessage }).make({
    init: () => null,
    update: {
      ClickedSuggest: ($) => $.run(SuggestTags.make({})),
      CompletedSuggestTags: ($) => $.model,
    },
    view: (h) => h.button.on("click", TagsMessage.ClickedSuggest()).children("Suggest tags"),
  });

  const WriterMessage = UiSchema.TaggedEnum({ UpdatedTitle: { title: Schema.String } });
  // This compiles only while Folio's children keep what they require: annotated as
  // `View.Children<M>`, `FieldSection` would refuse `Tags`.
  const Writer = Html.component({
    name: "Writer",
    model: Schema.Struct({ title: Schema.String }),
    message: WriterMessage,
  }).make({
    init: () => ({ title: "Hello" }),
    update: { UpdatedTitle: (_, { title }) => ({ title }) },
    view: (h, model) =>
      DocumentColumn(h, [
        TitleField(h, {
          id: "title",
          label: "Title",
          value: model.title,
          placeholder: "Title",
          onInput: (title) => WriterMessage.UpdatedTitle({ title }),
        }),
        FieldSection(h, "Details", [Tags(h, {})]),
      ]),
  });

  it("keeps the title on one line: Enter adds nothing, a pasted line end is a space", () =>
    Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const s = yield* HtmlScene.make(Writer, {});
          const title = HtmlLocator.role("textbox", { name: "Title" });
          expect(() =>
            s
              .type(title, "Hello\n", { inputType: "insertLineBreak" })
              .expectIgnored()
              .expect(title)
              .toHaveValue("Hello")
              .type(title, "Hello\nwide world", { inputType: "insertFromPaste" })
              .expect(title)
              .toHaveValue("Hello wide world"),
          ).not.toThrow();
        }),
      ),
    ));
});
