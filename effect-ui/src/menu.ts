import ComputerIcon from "@hugeicons/core-free-icons/ComputerIcon";
import Moon02Icon from "@hugeicons/core-free-icons/Moon02Icon";
import Sun03Icon from "@hugeicons/core-free-icons/Sun03Icon";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";
import { Popover } from "effect/ui/kit";
import type { PopoverDismissReason } from "effect/ui/kit";

import { Icon } from "./parts.ts";
import type { IconData } from "./parts.ts";
import type { ThemeMode } from "./preferences.ts";
import { SidebarLabel } from "./sidebar.ts";

/**
 * SidebarMenu: quick settings in a popover over the Sidebar's footer, as tBC's admin draws its
 * Appearance menu. The trigger is a footer row (`SidebarLabel`); the app owns whether it is open
 * and passes the rows as `children`, built from the parts below.
 *
 * Children and controls are type parameters, never `View.Children<M>` annotations, so a row can
 * hold a component that runs Commands, such as a custom picker.
 */

export type SidebarMenuConfig<M, C extends View.Children<M>> = Readonly<{
  /** The Popover's key, `sidebar-menu` unless set. */
  key?: string;
  open: boolean;
  icon: IconData;
  /** The footer row's text. */
  label: string;
  /** The trigger's tooltip and accessible name, `label` unless set. */
  title?: string;
  onOpen: M;
  /** Escape, a press outside or focus leaving. */
  onClose: (reason: PopoverDismissReason) => M;
  children: C;
}>;

/**
 * Parts: `.ui-menu` (around the trigger), `button.ui-menu-trigger` (the kit's `aria-expanded`
 * and `data-popup-open`) holding `SidebarLabel`'s `.ui-side-label`, then in the top layer
 * `.ui-menu-positioner` (`data-side`) and `.ui-menu-popup`. It opens above the trigger, from
 * its start edge.
 */
export const SidebarMenu = <M, C extends View.Children<M>>(
  h: Html.H<M>,
  config: SidebarMenuConfig<M, C>,
) => {
  const title = config.title ?? config.label;
  return Popover(h, {
    key: config.key ?? "sidebar-menu",
    props: { open: config.open, side: "top", align: "start", sideOffset: 8 },
    onEmit: {
      RequestedOpen: () => config.onOpen,
      RequestedClose: ({ reason }) => config.onClose(reason),
      Settled: () => undefined,
    },
    view: (popover) =>
      h.div.class("ui-menu").children(
        popover
          .trigger({
            element: h.button.class("ui-menu-trigger").attrs({ title, "aria-label": title }),
          })
          .children(SidebarLabel(h, config.icon, config.label)),
        popover
          .portal(h.div)
          ?.children(
            popover
              .positioner(h.div)
              .class("ui-menu-positioner")
              .children(popover.popup(h.div).class("ui-menu-popup").children(config.children)),
          ),
      ),
  });
};

/** A group's heading: `p.ui-menu-label`. */
export const MenuLabel = <M>(h: Html.H<M>, text: string) =>
  h.p.class("ui-menu-label").children(text);

/** A rule between groups: `div.ui-menu-separator`. */
export const MenuSeparator = <M>(h: Html.H<M>) =>
  h.div.class("ui-menu-separator").attr("role", "separator");

/** A line of small print under a row: `p.ui-menu-note`. */
export const MenuNote = <M>(h: Html.H<M>, text: string) => h.p.class("ui-menu-note").children(text);

/** The colour mode's words, in English unless the app passes others. */
export const themeModeLabels: Record<ThemeMode, string> = {
  light: "Light",
  dark: "Dark",
  system: "System",
};

const themeModeIcons: Record<ThemeMode, IconData> = {
  light: Sun03Icon,
  dark: Moon02Icon,
  system: ComputerIcon,
};

/**
 * Light, Dark and System as a segmented control. Parts: `div.ui-menu-segments` (a `group`),
 * `button.ui-segment` with `aria-pressed` on the current mode, an icon and its word.
 */
export const ThemeModeSegments = <M>(
  h: Html.H<M>,
  config: Readonly<{
    current: ThemeMode;
    onChange: (mode: ThemeMode) => M;
    /** The group's name for screen readers, `Mode` unless set. */
    label?: string;
    labels?: Partial<Record<ThemeMode, string>>;
  }>,
) => {
  const labels = { ...themeModeLabels, ...config.labels };
  return h.div
    .class("ui-menu-segments")
    .attrs({ role: "group", "aria-label": config.label ?? "Mode" })
    .children(
      (["light", "dark", "system"] as const).map((mode) =>
        h.button
          .key(mode)
          .class("ui-segment")
          .attrs({ type: "button", "aria-pressed": config.current === mode ? "true" : "false" })
          .on("click", config.onChange(mode))
          .children(Icon(h, themeModeIcons[mode]), labels[mode]),
      ),
    );
};

/**
 * One setting as a row: its name, then what is chosen now (`lead`, such as a swatch or a flag)
 * beside its control, such as `MenuSelect`. Parts: `div.ui-menu-row`, `label.ui-menu-row-label`
 * (for the control's `id`), `span.ui-menu-row-control`.
 */
export const MenuRow = <
  M,
  Control extends View.Children<M>[number],
  Lead extends View.Children<M>[number] = undefined,
>(
  h: Html.H<M>,
  config: Readonly<{ id: string; label: string; lead?: Lead; control: Control }>,
) =>
  h.div
    .class("ui-menu-row")
    .children(
      h.label.class("ui-menu-row-label").attr("for", config.id).children(config.label),
      h.span.class("ui-menu-row-control").children(config.lead, config.control),
    );

/** A native dropdown for a `MenuRow`: `select.ui-menu-select`. */
export const MenuSelect = <M, Value extends string>(
  h: Html.H<M>,
  config: Readonly<{
    id: string;
    value: Value;
    options: ReadonlyArray<readonly [Value, string]>;
    onChange: (value: Value) => M;
  }>,
) =>
  h.select
    .class("ui-menu-select")
    .attr("id", config.id)
    .value(config.value)
    .on("change", ({ value }) =>
      config.onChange(config.options.find(([option]) => option === value)?.[0] ?? config.value),
    )
    .children(
      config.options.map(([value, text]) =>
        h.option.key(value).attr("value", value).children(text),
      ),
    );

/** A checkbox and its words, the whole row pressable: `label.ui-menu-check` around `input`, `span`. */
export const MenuCheck = <M>(
  h: Html.H<M>,
  config: Readonly<{ label: string; checked: boolean; onChange: (checked: boolean) => M }>,
) =>
  h.label.class("ui-menu-check").children(
    h.input
      .attr("type", "checkbox")
      .checked(config.checked)
      .on("change", ({ checked }) => config.onChange(checked)),
    h.span.children(config.label),
  );
