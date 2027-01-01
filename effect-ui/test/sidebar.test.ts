import { Effect, Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing";
import { TestHost } from "effect/ui/testing";
import { expect, it } from "vitest";

import { Sidebar, SidebarLabel } from "../src/sidebar.ts";

const Message = UiSchema.TaggedEnum({ Toggle: {}, Leave: {}, Open: {}, Close: {} });
const Shell = Html.component({
  name: "Shell",
  model: Schema.Struct({ collapsed: Schema.Boolean, open: Schema.Boolean }),
  message: Message,
}).make({
  init: () => ({ collapsed: false, open: false }),
  update: {
    Toggle: ($) => $.evolve({ collapsed: !$.model.collapsed }),
    Leave: ($) => $.model,
    Open: ($) => $.evolve({ open: true }),
    Close: ($) => $.evolve({ open: false }),
  },
  view: (h, model) =>
    Sidebar(h, {
      brand: "Studio",
      home: h.a.attr("href", "/").children(SidebarLabel(h, [], "Home")),
      navLabel: "Sections",
      groups: [
        { label: "Work", href: "/work", isCurrent: true, items: [] },
        { label: "About", items: [] },
      ],
      footer: h.button.children("Settings"),
      isRailCollapsed: model.collapsed,
      isRailSettling: false,
      toggleLabel: model.collapsed ? "Expand" : "Collapse",
      onToggleRail: Message.Toggle(),
      onLeaveRail: Message.Leave(),
      drawer: {
        title: "Navigation",
        closeLabel: "Close",
        open: model.open,
        onOpen: Message.Open(),
        onClose: Message.Close(),
      },
    }),
});

it("keeps named links and distinguishes linked headings from labels in the rail", () =>
  expect(
    Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const play = yield* HtmlPlay.make(Shell, {});
          yield* play.click(HtmlLocator.role("button", { name: "Collapse" }));
          yield* play
            .expect(HtmlLocator.role("button", { name: "Expand" }))
            .toHaveAttribute("aria-expanded", "false");
          yield* play
            .expect(HtmlLocator.role("link", { name: "Home" }))
            .toHaveAttribute("href", "/");
          yield* play
            .expect(HtmlLocator.role("link", { name: "Work" }))
            .toHaveAttribute("aria-current", "page");
          yield* play.expect(HtmlLocator.role("link", { name: "About" })).toBeAbsent();
          yield* play.expect(HtmlLocator.role("button", { name: "Settings" })).toExist();
        }).pipe(Effect.provide(TestHost.layer())),
      ),
    ),
  ).resolves.toBeUndefined());
