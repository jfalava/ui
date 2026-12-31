import { Toast } from "@jfalava/ui-effect-ui/toast";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { ToastProvider } from "effect/ui/kit";

import { row } from "../parts.ts";

/** Buttons that post toasts to the Toasts around the page. */

const ToastMessage = UiSchema.TaggedEnum({
  ClickedSave: {},
  ClickedFail: {},
  ClickedInfo: {},
});

export const ToastDemo = Html.component({
  name: "ToastDemo",
  props: Schema.Struct({}),
  model: Schema.Struct({ saves: Schema.Int }),
  message: ToastMessage,
}).make({
  init: () => ({ saves: 0 }),
  update: {
    // One id, so each save replaces the last toast instead of stacking another.
    ClickedSave: ($) => {
      const saves = $.model.saves + 1;
      return $.evolve({ saves }).send(
        ToastProvider,
        Toast.RequestedAdd({
          toast: {
            id: "demo-save",
            type: "success",
            title: "Saved",
            description: saves === 1 ? "Weekend groceries" : `Saved ${saves} times; one toast`,
          },
        }),
      );
    },
    ClickedFail: ($) =>
      $.send(
        ToastProvider,
        Toast.RequestedAdd({
          toast: {
            id: "demo-fail",
            type: "error",
            title: "Could not sync",
            description: "The list is saved on this device and syncs when you are back online.",
          },
        }),
      ),
    ClickedInfo: ($) =>
      $.send(
        ToastProvider,
        Toast.RequestedAdd({ toast: { id: "demo-info", type: "info", title: "Link copied" } }),
      ),
  },
  view: (h) =>
    row(h, [
      h.button
        .class("ui-button")
        .attrs({ type: "button", "data-variant": "primary" })
        .on("click", ToastMessage.ClickedSave())
        .children("Save"),
      h.button
        .class("ui-button")
        .attr("type", "button")
        .on("click", ToastMessage.ClickedFail())
        .children("Fail to sync"),
      h.button
        .class("ui-button")
        .attr("type", "button")
        .on("click", ToastMessage.ClickedInfo())
        .children("Copy a link"),
    ]),
});
