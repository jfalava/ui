import { Effect, Schema } from "effect";
import { Command, Component } from "effect/ui";

/**
 * Goes to an href an Omnibar or the palette picked: a section of this page by its anchor, or
 * anything else in a new tab when asked and in this one otherwise.
 */
export const GoTo = Command.make(
  "GoTo",
  { args: { href: Schema.String, isNewTab: Schema.Boolean } },
  ({ href, isNewTab }) =>
    Effect.sync(() => {
      if (isNewTab) {
        window.open(href, "_blank", "noopener");
      } else if (href.startsWith("#")) {
        // Setting the same hash again would not scroll, so scroll first and then record it.
        document.getElementById(href.slice(1))?.scrollIntoView({ block: "start" });
        history.replaceState(null, "", href);
      } else {
        window.location.assign(href);
      }
      return Component.noop;
    }),
);
