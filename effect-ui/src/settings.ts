import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";
import { Dialog } from "effect/ui/kit";
import type { DialogDismissReason } from "effect/ui/kit";

import { Icon } from "./parts.ts";
import type { IconData } from "./parts.ts";

/**
 * SettingsWindow: settings in a window over the app, as Claude shows them. A title bar with a
 * close button, the list of sections in groups split by a rule, and the open section. The app
 * owns whether the window is open and which section shows, and passes that section's content as
 * `children`; its CSS lays the window out, such as the list down the left on desktops and as a
 * row of tabs across the top on phones.
 *
 * Children and slots are type parameters, never `View.Children<M>` annotations, so a section can
 * hold components that run Commands or read Queries.
 */

/** One entry in the window's list of sections. */
export type SettingsSection<Id extends string> = Readonly<{
  id: Id;
  label: string;
  icon: IconData;
}>;

/**
 * The window's words, in English unless the app passes others. Those that name the window are
 * whole sentences from its title, so a language words and cases them its own way; the English
 * lowercases it, as "Close settings" does.
 */
export const settingsLabels = {
  title: "Settings",
  /** The close button's name for screen readers. */
  close: (title: string) => `Close ${title.toLowerCase()}`,
  /** The section list's name for screen readers. */
  sections: (title: string) => `${title} sections`,
};
export type SettingsLabels = typeof settingsLabels;

export type SettingsWindowConfig<M, Id extends string, C extends View.Children<M>> = Readonly<{
  /** The Dialog's key, `settings` unless set. */
  key?: string;
  open: boolean;
  /** The window's title, `labels.title` (`Settings`) unless set. */
  title?: string;
  /** The window's words; any left out are `settingsLabels`' English. */
  labels?: Partial<SettingsLabels>;
  /** The sections, in groups; a rule separates the groups. */
  groups: ReadonlyArray<ReadonlyArray<SettingsSection<Id>>>;
  /** The section on show. */
  active: Id;
  onSelect: (id: Id) => M;
  /** The close button, Escape or a press outside. */
  onClose: (reason: DialogDismissReason) => M;
  /** The active section's content, under its heading. */
  children: C;
}>;

const navItem = <M, Id extends string>(
  h: Html.H<M>,
  section: SettingsSection<Id>,
  isActive: boolean,
  onSelect: (id: Id) => M,
) =>
  h.button
    .key(section.id)
    .class("ui-settings-tab")
    .attrs({ type: "button", "aria-current": isActive ? "page" : undefined })
    .on("click", onSelect(section.id))
    .children(Icon(h, section.icon), section.label);

/**
 * Parts: `.ui-settings` (a `display: contents` wrapper), the Dialog's `.ui-settings-backdrop`,
 * `.ui-settings-viewport` and `.ui-settings-popup` (the kit's `data-open`, `data-starting-style`
 * and `data-ending-style`), `.ui-settings-head` with `h2.ui-settings-title` and
 * `button.ui-settings-close`, `.ui-settings-body` around `nav.ui-settings-nav` (with
 * `hr.ui-settings-rule` between groups and `button.ui-settings-tab`, `aria-current` on the open
 * one) and `section.ui-settings-section` (`h3.ui-settings-heading`, then the children).
 * `layout.css` fixes the backdrop and the viewport over the window.
 */
export const SettingsWindow = <M, Id extends string, C extends View.Children<M>>(
  h: Html.H<M>,
  config: SettingsWindowConfig<M, Id, C>,
) => {
  const labels = { ...settingsLabels, ...config.labels };
  const title = config.title ?? labels.title;
  const active = config.groups.flat().find((section) => section.id === config.active);
  return Dialog(h, {
    key: config.key ?? "settings",
    props: { open: config.open },
    onEmit: {
      RequestedOpen: () => undefined,
      RequestedClose: ({ reason }) => config.onClose(reason),
      Settled: () => undefined,
    },
    // The view needs one element even while the portal is closed.
    view: (dialog) =>
      h.div.class("ui-settings").children(
        dialog.portal(h.div)?.children(
          dialog.backdrop(h.div)?.class("ui-settings-backdrop"),
          dialog
            .viewport(h.div)
            .class("ui-settings-viewport")
            .children(
              dialog
                .popup(h.div)
                .class("ui-settings-popup")
                .children(
                  h.div.class("ui-settings-head").children(
                    dialog.title(h.h2).class("ui-settings-title").children(title),
                    dialog
                      .close(h.button)
                      .class("ui-settings-close")
                      .attrs({ type: "button", "aria-label": labels.close(title) })
                      .children(Icon(h, Cancel01Icon)),
                  ),
                  h.div.class("ui-settings-body").children(
                    h.nav
                      .class("ui-settings-nav")
                      .attr("aria-label", labels.sections(title))
                      .children(
                        config.groups.flatMap((group, index) => [
                          index > 0 && h.hr.key(`rule-${index}`).class("ui-settings-rule"),
                          ...group.map((section) =>
                            navItem(h, section, section.id === config.active, config.onSelect),
                          ),
                        ]),
                      ),
                    h.section
                      .class("ui-settings-section")
                      .attr("aria-label", active?.label ?? title)
                      .children(
                        h.h3.class("ui-settings-heading").children(active?.label ?? ""),
                        config.children,
                      ),
                  ),
                ),
            ),
        ),
      ),
  });
};

/**
 * One setting: its label and a hint, then its control, as the rows of Claude's settings. Wrap a
 * switch or checkbox in it with `as: "label"` so the whole row toggles it.
 *
 * Parts: `.ui-setting-row` (a `label` or `div`), `span.ui-setting-text` around
 * `span.ui-setting-label` and `span.ui-setting-hint`, then the control.
 */
export const SettingRow = <M, Control extends View.Children<M>[number]>(
  h: Html.H<M>,
  config: Readonly<{
    label: string;
    hint?: string;
    control: Control;
    as?: "div" | "label";
    id?: string;
  }>,
) =>
  (config.as === "label" ? h.label : h.div)
    .class("ui-setting-row")
    .attr("id", config.id)
    .children(
      h.span
        .class("ui-setting-text")
        .children(
          h.span.class("ui-setting-label").children(config.label),
          config.hint === undefined ? null : h.span.class("ui-setting-hint").children(config.hint),
        ),
      config.control,
    );
