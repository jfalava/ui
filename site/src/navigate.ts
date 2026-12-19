import { Effect, Schema } from "effect";
import { Command, Component } from "effect/ui";

/**
 * Goes to an href an Omnibar or the palette picked: anything in a new browser tab when asked, a
 * section of this page through its `#hash`, which the page shows in the focused pane, and
 * anything else in this tab.
 */
export const GoTo = Command.make(
  "GoTo",
  { args: { href: Schema.String, isNewTab: Schema.Boolean } },
  ({ href, isNewTab }) =>
    Effect.sync(() => {
      if (isNewTab) {
        window.open(href, "_blank", "noopener");
      } else if (href.startsWith("#")) {
        window.location.hash = href;
      } else {
        window.location.assign(href);
      }
      return Component.noop;
    }),
);

/**
 * Puts the focused pane's section in the address bar, without a history entry or a jump: its
 * anchor, or no `#hash` for the Overview.
 */
export const ShowSection = Command.make(
  "ShowSection",
  { args: { section: Schema.NullOr(Schema.String) } },
  ({ section }) =>
    Effect.sync(() => {
      const { pathname, search } = window.location;
      history.replaceState(null, "", section === null ? `${pathname}${search}` : `#${section}`);
      return Component.noop;
    }),
);
