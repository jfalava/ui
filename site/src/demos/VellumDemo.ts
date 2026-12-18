import { Vellum, allKinds } from "@jfalava/ui-effect-ui/vellum";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

/** Vellum over a Markdown body this demo owns, as a page owns its draft. */

const sample = `## Weekend groceries

Everything for Saturday's lunch, and the **coffee** we ran out of.

- Tomatoes
- Fresh basil
- Two bags of coffee

> Ask at the counter whether the bakery still has rye.
`;

const VellumMessage = UiSchema.TaggedEnum({ Changed: { markdown: Schema.String } });

export const VellumDemo = Html.component({
  name: "VellumDemo",
  props: Schema.Struct({}),
  model: Schema.Struct({ markdown: Schema.String }),
  message: VellumMessage,
}).make({
  init: () => ({ markdown: sample }),
  update: { Changed: ($, { markdown }) => $.evolve({ markdown }) },
  view: (h, model) =>
    h.div.class("max-w-3xl").children(
      Vellum(h, {
        props: {
          id: "vellum-demo",
          label: "List notes",
          markdown: model.markdown,
          kinds: allKinds,
          error: null,
        },
        onEmit: { Changed: ({ markdown }) => VellumMessage.Changed({ markdown }) },
      }),
    ),
});
