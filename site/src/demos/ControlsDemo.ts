import { Kbd, ShortcutHint, resolveMod } from "@jfalava/ui-effect-ui/hotkeys";
import { TonePill, Tone } from "@jfalava/ui-effect-ui/omnibar";
import { SectionTabs } from "@jfalava/ui-effect-ui/section-tabs";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { row, specimen } from "../parts.ts";

/** ui-look's controls: buttons, a card, fields, a status select, pills, tabs and key caps. */

const statuses = [
  ["reading", "Reading", "blue"],
  ["completed", "Completed", "green"],
  ["on_hold", "On hold", "orange"],
  ["dropped", "Dropped", "red"],
  ["planned", "Planned", "plain"],
] as const;
const Status = Schema.Literals(statuses.map(([value]) => value));
const toneOf = (status: typeof Status.Type) =>
  statuses.find(([value]) => value === status)?.[2] ?? "plain";

const View = Schema.Literals(["list", "board", "calendar"]);
const viewLabels = { list: "List", board: "Board", calendar: "Calendar" };

const savedTitle = "Weekend groceries";

const ControlsMessage = UiSchema.TaggedEnum({
  ChangedTitle: { title: Schema.String },
  ChangedEmail: { email: Schema.String },
  PickedStatus: { status: Status },
  PickedView: { view: View },
});

const buttons = <M>(h: Html.H<M>) => [
  h.button.class("ui-button").attr("type", "button").children("Default"),
  h.button
    .class("ui-button")
    .attrs({ type: "button", "data-variant": "primary" })
    .children("Primary"),
  h.button
    .class("ui-button")
    .attrs({ type: "button", "data-variant": "danger" })
    .children("Remove"),
  h.button
    .class("ui-button")
    .attrs({ type: "button", "data-variant": "destructive", "data-size": "sm" })
    .children("Delete forever"),
  h.button.class("ui-button").attrs({ type: "button", "data-size": "sm" }).children("Small"),
  h.button.class("ui-button").attr("type", "button").disabled(true).children("Disabled"),
];

export const ControlsDemo = Html.component({
  name: "ControlsDemo",
  props: Schema.Struct({}),
  model: Schema.Struct({
    title: Schema.String,
    email: Schema.String,
    status: Status,
    view: View,
  }),
  message: ControlsMessage,
}).make({
  init: () => ({ title: savedTitle, email: "jorge@", status: "reading", view: "list" }),
  update: {
    ChangedTitle: ($, { title }) => $.evolve({ title }),
    ChangedEmail: ($, { email }) => $.evolve({ email }),
    PickedStatus: ($, { status }) => $.evolve({ status }),
    PickedView: ($, { view }) => $.evolve({ view }),
  },
  view: (h, model) => {
    const isEmailValid = /^[^@\s]+@[^@\s]+\.[^@\s]+$/u.test(model.email);
    return h.div.class("space-y-8").children(
      specimen(h, "Buttons: ui-button, with data-variant and data-size", row(h, buttons(h))),
      specimen(
        h,
        "On a card: plain buttons use the page colour",
        h.div
          .class("ui-card max-w-xl space-y-3")
          .children(
            h.p.class("text-sm").children("Two lists wait to sync, the oldest since 09:14."),
            row(h, buttons(h)),
          ),
      ),
      specimen(
        h,
        "Fields: ui-field, with data-changed and aria-invalid",
        h.div.class("grid max-w-xl gap-4 sm:grid-cols-2").children(
          h.label
            .class("ui-field")
            .attr("data-changed", model.title === savedTitle ? undefined : "")
            .children(
              h.span.children("List title"),
              h.input
                .attr("type", "text")
                .value(model.title)
                .on("input", ({ value }) => ControlsMessage.ChangedTitle({ title: value })),
            ),
          h.label.class("ui-field").children(
            h.span.children("Email"),
            h.input
              .attrs({
                type: "email",
                "aria-invalid": isEmailValid ? undefined : "true",
              })
              .value(model.email)
              .on("input", ({ value }) => ControlsMessage.ChangedEmail({ email: value })),
          ),
        ),
      ),
      specimen(
        h,
        "A status that changes on pick: ui-tone-select, and the pills it matches",
        row(h, [
          h.select
            .class("ui-tone-select")
            .attrs({ "aria-label": "Status", "data-tone": toneOf(model.status) })
            .value(model.status)
            .on("change", ({ value }) =>
              Schema.is(Status)(value)
                ? ControlsMessage.PickedStatus({ status: value })
                : undefined,
            )
            .children(
              statuses.map(([value, label]) =>
                h.option.key(value).attr("value", value).children(label),
              ),
            ),
          ...Tone.literals.map((tone) => TonePill(h, { text: tone, tone })),
        ]),
      ),
      specimen(
        h,
        "View tabs: SectionTabs",
        row(h, [
          SectionTabs(h, {
            label: "View",
            current: model.view,
            buttons: View.literals.map((view) => ({
              id: view,
              label: viewLabels[view],
              onSelect: ControlsMessage.PickedView({ view }),
            })),
          }),
        ]),
      ),
      specimen(
        h,
        "Key caps: Kbd, and a ShortcutHint inside a button",
        row(h, [
          Kbd(h, ["⌘", "K"]),
          Kbd(h, ["Ctrl", "Alt", "N"]),
          h.button
            .class("ui-button")
            .attrs({
              type: "button",
              "data-variant": "primary",
              "aria-keyshortcuts": resolveMod("Mod+S"),
            })
            .children("Save", ShortcutHint(h, "Mod+S")),
        ]),
      ),
    );
  },
});
