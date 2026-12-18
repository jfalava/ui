import { Effect, Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing";
import { TestHost } from "effect/ui/testing";
import { expect, it } from "vitest";

import {
  MenuCheck,
  MenuLabel,
  MenuRow,
  MenuSelect,
  MenuSeparator,
  SidebarMenu,
  ThemeModeSegments,
} from "../src/menu.ts";
import { ThemeMode } from "../src/preferences.ts";

const Density = Schema.Literals(["roomy", "snug"]);
const Message = UiSchema.TaggedEnum({
  Opened: {},
  Closed: {},
  PickedMode: { mode: ThemeMode },
  PickedDensity: { density: Density },
  Toggled: { checked: Schema.Boolean },
});
const Shell = Html.component({
  name: "Shell",
  model: Schema.Struct({
    open: Schema.Boolean,
    mode: ThemeMode,
    density: Density,
    checked: Schema.Boolean,
  }),
  message: Message,
}).make({
  init: () => ({ open: false, mode: "system" as const, density: "snug" as const, checked: false }),
  update: {
    Opened: ($) => $.evolve({ open: true }),
    Closed: ($) => $.evolve({ open: false }),
    PickedMode: ($, { mode }) => $.evolve({ mode }),
    PickedDensity: ($, { density }) => $.evolve({ density }),
    Toggled: ($, { checked }) => $.evolve({ checked }),
  },
  view: (h, model) =>
    SidebarMenu(h, {
      open: model.open,
      icon: [],
      label: "Appearance",
      title: "Apariencia",
      onOpen: Message.Opened(),
      onClose: () => Message.Closed(),
      children: [
        MenuLabel(h, "Mode"),
        ThemeModeSegments(h, {
          current: model.mode,
          onChange: (mode) => Message.PickedMode({ mode }),
          labels: { dark: "Oscuro" },
        }),
        MenuSeparator(h),
        MenuRow(h, {
          id: "density",
          label: "Density",
          control: MenuSelect(h, {
            id: "density",
            value: model.density,
            options: [
              ["roomy", "Roomy"],
              ["snug", "Snug"],
            ],
            onChange: (density) => Message.PickedDensity({ density }),
          }),
        }),
        MenuCheck(h, {
          label: "Keep open",
          checked: model.checked,
          onChange: (checked) => Message.Toggled({ checked }),
        }),
      ],
    }),
});

it("opens from its footer row and reports each row's choice as a typed Message", () =>
  expect(
    Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const play = yield* HtmlPlay.make(Shell, {});
          const trigger = HtmlLocator.role("button", { name: "Apariencia" });
          const density = HtmlLocator.label("Density");
          yield* play.expect(HtmlLocator.role("group", { name: "Mode" })).toBeAbsent();
          yield* play.click(trigger);
          yield* play.expect(trigger).toHaveAttribute("aria-expanded", "true");
          yield* play
            .expect(HtmlLocator.role("button", { name: "System" }))
            .toHaveAttribute("aria-pressed", "true");
          yield* play.click(HtmlLocator.role("button", { name: "Oscuro" }));
          yield* play
            .expect(HtmlLocator.role("button", { name: "Oscuro" }))
            .toHaveAttribute("aria-pressed", "true");
          yield* play
            .expect(HtmlLocator.role("button", { name: "System" }))
            .toHaveAttribute("aria-pressed", "false");
          yield* play.change(density, "roomy");
          yield* play.expect(density).toHaveValue("roomy");
          // A value outside the options keeps the current one instead of reporting a stray string.
          yield* play.change(density, "cramped");
          yield* play.expect(density).toHaveValue("roomy");
          yield* play.click(HtmlLocator.label("Keep open"));
          yield* play.expect(HtmlLocator.label("Keep open")).toBeChecked();
          yield* play.click(trigger);
          yield* play.expect(HtmlLocator.role("group", { name: "Mode" })).toBeAbsent();
          yield* play.expect(trigger).toHaveAttribute("aria-expanded", "false");
        }).pipe(Effect.provide(TestHost.layer())),
      ),
    ),
  ).resolves.toBeUndefined());
