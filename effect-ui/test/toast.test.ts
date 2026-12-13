import ArrowRight02Icon from "@hugeicons/core-free-icons/ArrowRight02Icon";
import { Effect, Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing";
import { TestHost } from "effect/ui/testing";
import { ToastProvider } from "effect/ui/kit";
import { expect, it } from "vitest";

import { Toast, Toasts } from "../src/toast.ts";

const Message = UiSchema.TaggedEnum({ Copy: { copied: Schema.Boolean } });
const Actions = Html.component({ name: "Actions", model: Schema.Null, message: Message }).make({
  init: () => null,
  update: {
    Copy: ($, { copied }) =>
      $.send(
        ToastProvider,
        Toast.RequestedAdd({
          toast: copied
            ? { id: "copy", title: "Copied" }
            : { id: "copy", title: "Copy manually", description: "example.org", timeout: 0 },
        }),
      ),
  },
  view: (h) =>
    h.div(
      h.button.on("click", Message.Copy({ copied: false })).children("Copy"),
      h.button.on("click", Message.Copy({ copied: true })).children("Retry"),
    ),
});
const AppMessage = UiSchema.TaggedEnum({ Opened: {} });
const App = Html.component({ name: "App", model: Schema.Int, message: AppMessage }).make({
  init: () => 0,
  update: { Opened: ($) => $.model + 1 },
  view: (h, opened) =>
    h.div(
      h.output.children(`Opened ${opened}`),
      Toasts(h, {
        label: "Avisos",
        closeLabel: "Cerrar",
        children: Actions(h, {}),
        action: (toast) =>
          toast.description === undefined
            ? undefined
            : { label: "Open", icon: ArrowRight02Icon, message: AppMessage.Opened() },
      }),
    ),
});

it("renders localized controls and replaces manual copy instructions on retry", () =>
  expect(
    Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const play = yield* HtmlPlay.make(App, {});
          yield* play.click(HtmlLocator.role("button", { name: "Copy" }));
          yield* play
            .expect(HtmlLocator.role("region", { name: "Avisos" }))
            .toHaveAttribute("aria-live", "polite");
          yield* play.expect(HtmlLocator.role("dialog")).toHaveText(/example\.org/u);
          yield* play.expect(HtmlLocator.role("button", { name: "Cerrar" })).toExist();
          yield* play.click(HtmlLocator.role("button", { name: "Retry" }));
          yield* play.expect(HtmlLocator.role("dialog")).toHaveText("Copied");
        }).pipe(Effect.provide(TestHost.layer())),
      ),
    ),
  ).resolves.toBeUndefined());

it("gives only the chosen toasts an action, which reaches the component that draws Toasts", () =>
  expect(
    Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const play = yield* HtmlPlay.make(App, {});
          yield* play.click(HtmlLocator.role("button", { name: "Copy" }));
          yield* play.click(HtmlLocator.role("button", { name: "Open" }));
          yield* play.expect(HtmlLocator.role("status")).toHaveText("Opened 1");
          yield* play.expect(HtmlLocator.role("dialog")).toHaveText(/example\.org/u);
          yield* play.click(HtmlLocator.role("button", { name: "Retry" }));
          yield* play.expect(HtmlLocator.role("dialog")).toHaveText("Copied");
          yield* play.expect(HtmlLocator.role("button", { name: "Open" })).toBeAbsent();
        }).pipe(Effect.provide(TestHost.layer())),
      ),
    ),
  ).resolves.toBeUndefined());
