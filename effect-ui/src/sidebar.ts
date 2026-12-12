import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import PanelLeftCloseIcon from "@hugeicons/core-free-icons/PanelLeftCloseIcon";
import PanelLeftOpenIcon from "@hugeicons/core-free-icons/PanelLeftOpenIcon";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";
import { Drawer } from "effect/ui/kit";

import { Icon } from "./parts.ts";
import type { IconData } from "./parts.ts";

/** The children of a sidebar link, action or popover trigger. */
export const SidebarLabel = <M>(h: Html.H<M>, icon: IconData, label: string) =>
  h.span
    .class("ui-side-label")
    .children(Icon(h, icon, { strokeWidth: 1.7 }), h.span.children(label));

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

/** Import sidebar.css and place in an auto-width grid column. The caller owns routing and persistence. */
export const Sidebar = <M>(h: Html.H<M>, config: SidebarConfig<M>) => {
  const { drawer, isRailCollapsed, isRailSettling, toggleLabel } = config;
  const panel = (control: View.Input<M>, showFooter: boolean) =>
    h.div.class("ui-side-panel").children(
      h.div.class("ui-side-head").children(config.brand, control),
      h.nav.attr("aria-label", config.navLabel).children(
        config.home,
        ...config.groups.map(({ label, href, isCurrent, items }) =>
          h.section.attr("aria-label", label).children(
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
    "data-rail": isRailCollapsed ? "" : undefined,
    "data-rail-settling": isRailSettling ? "" : undefined,
  });
  return h.div.class("ui-side-layout").children(
    (isRailSettling ? aside.on("pointerleave", config.onLeaveRail) : aside).children(
      panel(
        h.button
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
                parts.title(h.h2).class("sr-only").children(drawer.title),
                panel(
                  parts
                    .close(h.button)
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
