import Menu01Icon from "@hugeicons/core-free-icons/Menu01Icon";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import { Icon } from "./parts.ts";

export type FrameConfig<M, R = never> = Readonly<{
  /** The page's name, or a trail of links ending in it. */
  title: View.Input<M>;
  /** Opens the Sidebar's drawer on phones. */
  onOpenNavigation: M;
  /** The drawer button's name. English unless the app passes its own. */
  menuLabel?: string;
  /** The page's search, beside the title; the app's CSS gives it its own row on phones. */
  search?: View.Input<M>;
  content: View.Input<M, R>;
}>;

/**
 * A page beside the Sidebar: a header with the drawer button, the title and the page's search,
 * then the page in `main#content`. The root draws it for pages without state of their own; a page
 * with its own search draws it, so the search's state stays in the page.
 *
 * Parts: `.ui-frame`, `header.ui-frame-header`, `.ui-frame-bar` (the header's row),
 * `button.ui-frame-menu` (the drawer button, which the app hides where the Sidebar shows),
 * `h1.ui-frame-title`, `.ui-frame-search` and `main.ui-frame-main`.
 */
export const Frame = <M, R>(h: Html.H<M>, config: FrameConfig<M, R>) =>
  h.div.class("ui-frame").children(
    h.header.class("ui-frame-header").children(
      h.div.class("ui-frame-bar").children(
        h.button
          .class("ui-frame-menu")
          .attrs({
            type: "button",
            "aria-label": config.menuLabel ?? "Open navigation",
            "aria-haspopup": "dialog",
          })
          .on("click", config.onOpenNavigation)
          .children(Icon(h, Menu01Icon)),
        h.h1.class("ui-frame-title").children(config.title),
        config.search !== undefined && h.div.class("ui-frame-search").children(config.search),
      ),
    ),
    h.main.class("ui-frame-main").attr("id", "content").children(config.content),
  );
