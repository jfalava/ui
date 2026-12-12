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
const App = Html.component({ name: "App", model: Schema.Null, message: Schema.Never }).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) => Toasts(h, { label: "Avisos", closeLabel: "Cerrar", children: Actions(h, {}) }),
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
