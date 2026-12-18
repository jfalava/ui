import { Effect, Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing";
import { expect, it } from "vitest";

import { Frame } from "../src/frame.ts";

const Message = UiSchema.TaggedEnum({ OpenedNavigation: {} });
const Page = Html.component({
  name: "Page",
  model: Schema.Struct({ opened: Schema.Finite }),
  message: Message,
}).make({
  init: () => ({ opened: 0 }),
  update: { OpenedNavigation: ($) => $.evolve({ opened: $.model.opened + 1 }) },
  view: (h, model) =>
    Frame(h, {
      title: "Registry",
      menuLabel: "Abrir navegación",
      onOpenNavigation: Message.OpenedNavigation(),
      search: h.input.attrs({ type: "search", "aria-label": "Search entries" }),
      content: h.p.attr("role", "status").children(`Opened ${model.opened}`),
    }),
});

it("titles the page, opens the drawer from its button and keeps the page's search", () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const scene = yield* HtmlScene.make(Page, {});
        expect(() =>
          scene
            .expect(HtmlLocator.role("heading", { name: "Registry" }))
            .toExist()
            .expect(HtmlLocator.role("searchbox", { name: "Search entries" }))
            .toExist()
            .click(HtmlLocator.role("button", { name: "Abrir navegación" }))
            .expect(HtmlLocator.role("status"))
            .toHaveText("Opened 1"),
        ).not.toThrow();
      }),
    ),
  ));
