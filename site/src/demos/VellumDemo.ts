import { SectionTabs } from "@jfalava/ui-effect-ui/section-tabs";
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

const Controls = Schema.Literals(["floating", "labelled"]);
const controlLabels = { floating: "Floating", labelled: "Labelled" };

const VellumMessage = UiSchema.TaggedEnum({
  Changed: { markdown: Schema.String },
  PickedControls: { controls: Controls },
});

export const VellumDemo = Html.component({
  name: "VellumDemo",
  /** Prefixes its element ids, so the demo can show in several panes at once. */
  props: Schema.Struct({ scope: Schema.String }),
  model: Schema.Struct({ markdown: Schema.String, controls: Controls }),
  message: VellumMessage,
}).make({
  init: () => ({ markdown: sample, controls: "floating" as const }),
  update: {
    Changed: ($, { markdown }) => $.evolve({ markdown }),
    PickedControls: ($, { controls }) => $.evolve({ controls }),
  },
  view: (h, model) =>
    h.div.class("max-w-3xl").children(
      h.div.class("mb-4 flex").children(
        SectionTabs(h, {
          label: "Controls",
          current: model.controls,
          buttons: Controls.literals.map((controls) => ({
            id: controls,
            label: controlLabels[controls],
            onSelect: VellumMessage.PickedControls({ controls }),
          })),
        }),
      ),
      Vellum(h, {
        props: {
          id: `${h.props.scope}-vellum-demo`,
          label: "List notes",
          markdown: model.markdown,
          kinds: allKinds,
          error: null,
          controls: model.controls,
        },
        onEmit: { Changed: ({ markdown }) => VellumMessage.Changed({ markdown }) },
      }),
    ),
});
