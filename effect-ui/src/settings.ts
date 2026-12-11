import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";
import { Dialog } from "effect/ui/kit";
import type { DialogDismissReason } from "effect/ui/kit";

import { Icon } from "./parts.ts";
import type { IconData } from "./parts.ts";

/**
 * SettingsWindow: settings in a window over the app, as Claude shows them. A title bar with a
 * close button, the sections listed down the left in groups split by a rule, and the open
 * section on the right, which scrolls on its own. On phones the sections become a row of tabs
 * across the top. The app owns whether the window is open and which section shows, and passes
 * that section's content as `children`.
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
    .attrs({ type: "button", "aria-current": isActive ? "page" : undefined })
    .on("click", onSelect(section.id))
    .class(
      "m-0 box-border flex h-9 shrink-0 cursor-pointer items-center gap-2.5 rounded-md border-0 px-2.5 py-0 [font-family:inherit] text-sm whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60 md:w-full",
      isActive
        ? "bg-nested font-medium text-foreground"
        : "bg-transparent text-muted-foreground hover:bg-raised hover:text-foreground",
    )
    .children(Icon(h, section.icon, { className: "size-4", strokeWidth: 1.7 }), section.label);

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
      h.div.class("contents").children(
        dialog.portal(h.div)?.children(
          dialog.backdrop(h.div)?.class("fixed inset-0 z-50 bg-black/60"),
          dialog
            .viewport(h.div)
            .class("fixed inset-0 z-50 flex items-center justify-center p-2 md:p-6")
            .children(
              dialog
                .popup(h.div)
                .class(
                  "box-border flex h-[min(46rem,100%)] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-raised text-foreground outline-none inset-shadow-lit shadow-overlay",
                )
                .children(
                  h.div
                    .class(
                      "flex shrink-0 items-center justify-between border-b border-background/60 py-2 pr-2 pl-5",
                    )
                    .children(
                      dialog.title(h.h2).class("m-0 text-base font-semibold").children(title),
                      dialog
                        .close(h.button)
                        .attrs({ type: "button", "aria-label": labels.close(title) })
                        .class(
                          "m-0 inline-flex size-9 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-muted-foreground transition-colors outline-none hover:bg-nested hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60",
                        )
                        .children(Icon(h, Cancel01Icon, { className: "size-4.5" })),
                    ),
                  h.div.class("flex min-h-0 flex-1 flex-col md:flex-row").children(
                    h.nav
                      .attr("aria-label", labels.sections(title))
                      .class(
                        "flex shrink-0 gap-1 overflow-x-auto border-b border-background/60 p-2 md:w-56 md:flex-col md:overflow-x-visible md:overflow-y-auto md:border-r md:border-b-0 md:p-3",
                      )
                      .children(
                        config.groups.flatMap((group, index) => [
                          index > 0 &&
                            h.hr
                              .key(`rule-${index}`)
                              .class(
                                "m-0 hidden shrink-0 border-0 border-t border-background/60 md:mx-2.5 md:my-2 md:block",
                              ),
                          ...group.map((section) =>
                            navItem(h, section, section.id === config.active, config.onSelect),
                          ),
                        ]),
                      ),
                    h.section
                      .attr("aria-label", active?.label ?? title)
                      .class("min-h-0 min-w-0 flex-1 overflow-y-auto px-5 pt-4 pb-8 md:px-7")
                      .children(
                        h.h3
                          .class("mt-0 mb-3 text-base font-semibold")
                          .children(active?.label ?? ""),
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
 * One setting: its label and a hint on the left, its control on the right, and a rule under it,
 * as the rows of Claude's settings. Where the two don't fit side by side, as on a phone, the
 * control moves under the label. Wrap a switch or checkbox in it with `as: "label"` so the
 * whole row toggles it.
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
    .attr("id", config.id)
    .class(
      "flex min-h-14 flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-background/60 py-3 last:border-b-0",
    )
    .children(
      h.span
        .class("flex min-w-0 flex-[1_1_12rem] flex-col gap-0.5")
        .children(
          h.span.class("text-sm font-medium").children(config.label),
          config.hint === undefined
            ? null
            : h.span.class("text-xs text-muted-foreground").children(config.hint),
        ),
      config.control,
    );
