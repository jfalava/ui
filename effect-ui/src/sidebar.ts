import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import PanelLeftCloseIcon from "@hugeicons/core-free-icons/PanelLeftCloseIcon";
import PanelLeftOpenIcon from "@hugeicons/core-free-icons/PanelLeftOpenIcon";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";
import { Drawer } from "effect/ui/kit";

import { Icon, flag, visuallyHidden } from "./parts.ts";
import type { IconData } from "./parts.ts";

/** The children of a sidebar link, action or popover trigger: `span.ui-side-label`. */
export const SidebarLabel = <M>(h: Html.H<M>, icon: IconData, label: string) =>
  h.span.class("ui-side-label").children(Icon(h, icon), h.span.children(label));

export type SidebarConfig<M> = Readonly<{
  brand: View.Input<M>;
  navLabel: string;
  home: View.Input<M>;
  groups: ReadonlyArray<
    Readonly<{
      label: string;
      href?: string;
      isCurrent?: boolean;
      items: ReadonlyArray<View.Input<M>>;
    }>
  >;
  footer: View.Input<M>;
  isRailCollapsed: boolean;
  isRailSettling: boolean;
  toggleLabel: string;
  onToggleRail: M;
  onLeaveRail: M;
  drawer: Readonly<{ open: boolean; title: string; closeLabel: string; onOpen: M; onClose: M }>;
}>;

/**
 * Grouped navigation: a desktop panel that can collapse to a rail, and the same panel in an
 * Effect drawer for phones. The caller owns routing, the rail's persistence and the drawer's
 * state; its CSS draws the panel, the rail and the breakpoint between panel and drawer.
 *
 * Parts: `.ui-side-layout` (two `display: contents` wrappers), `aside.ui-side` (`data-rail` while
 * collapsed, `data-rail-settling` until the pointer leaves after a toggle), `.ui-side-panel` in
 * it and in the drawer, `.ui-side-head` (the brand and `button.ui-side-toggle`, or
 * `button.ui-side-close` in the drawer), `nav.ui-side-nav`, `section.ui-side-group`,
 * `.ui-side-heading` (a `p`, or an `a` with `aria-current` when the group has a page),
 * `SidebarLabel`'s `.ui-side-label`, `.ui-side-foot` (not drawn on the desktop panel while the
 * drawer is open), and the drawer's `.ui-side-backdrop` and `.ui-side-drawer`, which
 * `layout.css` fixes to the window's left edge.
 */
export const Sidebar = <M>(h: Html.H<M>, config: SidebarConfig<M>) => {
  const { drawer, isRailCollapsed, isRailSettling, toggleLabel } = config;
  const panel = (control: View.Input<M>, showFooter: boolean) =>
    h.div.class("ui-side-panel").children(
      h.div.class("ui-side-head").children(config.brand, control),
      h.nav
        .class("ui-side-nav")
        .attr("aria-label", config.navLabel)
        .children(
          config.home,
          ...config.groups.map(({ label, href, isCurrent, items }) =>
            h.section
              .class("ui-side-group")
              .attr("aria-label", label)
              .children(
                href === undefined
                  ? h.p.class("ui-side-heading").children(h.span.children(label))
                  : h.a
                      .class("ui-side-heading")
                      .attrs({ href, "aria-current": isCurrent ? "page" : undefined })
                      .children(h.span.children(label), Icon(h, ArrowRight01Icon)),
                ...items,
              ),
          ),
        ),
      showFooter && h.div.class("ui-side-foot").children(config.footer),
    );
  const aside = h.aside.class("ui-side").attrs({
    "data-rail": flag(isRailCollapsed),
    "data-rail-settling": flag(isRailSettling),
  });
  return h.div.class("ui-side-layout").children(
    (isRailSettling ? aside.on("pointerleave", config.onLeaveRail) : aside).children(
      panel(
        h.button
          .class("ui-side-toggle")
          .attrs({
            type: "button",
            title: toggleLabel,
            "aria-label": toggleLabel,
            "aria-expanded": isRailCollapsed ? "false" : "true",
          })
          .on("click", config.onToggleRail)
          .children(Icon(h, isRailCollapsed ? PanelLeftOpenIcon : PanelLeftCloseIcon)),
        !drawer.open,
      ),
    ),
    Drawer(h, {
      key: "sidebar-drawer",
      props: { open: drawer.open, swipeDirection: "left" },
      onEmit: {
        RequestedOpen: () => drawer.onOpen,
        RequestedClose: () => drawer.onClose,
        Settled: () => undefined,
        Snapped: () => undefined,
      },
      view: (parts) =>
        h.div.class("ui-side-layout").children(
          parts.portal(h.div)?.children(
            parts.backdrop(h.div)?.class("ui-side-backdrop"),
            parts
              .popup(h.div)
              .class("ui-side-drawer")
              .children(
                parts.title(h.h2).attr("style", visuallyHidden).children(drawer.title),
                panel(
                  parts
                    .close(h.button)
                    .class("ui-side-close")
                    .attr("aria-label", drawer.closeLabel)
                    .children(Icon(h, Cancel01Icon)),
                  true,
                ),
              ),
          ),
        ),
    }),
  );
};
