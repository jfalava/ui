import { Effect, Schema } from "effect";
import { Command, Component } from "effect/ui";

import { cardStyle, pathOf, titleOf } from "./sections.ts";

/** Goes to an href outside this page that an Omnibar or the palette picked, in a new browser tab when asked. */
export const GoTo = Command.make(
  "GoTo",
  { args: { href: Schema.String, isNewTab: Schema.Boolean } },
  ({ href, isNewTab }) =>
    Effect.sync(() => {
      if (isNewTab) {
        window.open(href, "_blank", "noopener");
      } else {
        window.location.assign(href);
      }
      return Component.noop;
    }),
);

/**
 * Puts a section's path in the address bar and its name in the document's title, without a
 * history entry. An old `#hash` address becomes the section's path.
 */
export const showAddress = (section: string | null) => {
  const { pathname, search } = window.location;
  history.replaceState(null, "", `${pathOf(section, cardStyle(pathname))}${search}`);
  document.title = titleOf(section);
};

/** The address and the title follow the focused pane's section. */
export const ShowSection = Command.make(
  "ShowSection",
  { args: { section: Schema.NullOr(Schema.String) } },
  ({ section }) =>
    Effect.sync(() => {
      showAddress(section);
      return Component.noop;
    }),
);
