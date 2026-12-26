import type { Html } from "effect/ui/html";

type Section = Readonly<{ id: string; label: string }>;

/** Route links for search results, or a named group of buttons for local views. */
export type SectionTabsConfig<M> = Readonly<{
  label: string;
  current: string;
}> &
  (
    | { readonly links: ReadonlyArray<Section & { readonly href: string }> }
    | { readonly buttons: ReadonlyArray<Section & { readonly onSelect: M }> }
  );

export const SectionTabs = <M>(h: Html.H<M>, config: SectionTabsConfig<M>) =>
  "links" in config
    ? h.nav
        .class("ui-section-tabs")
        .attr("aria-label", config.label)
        .children(
          config.links.map(({ id, label, href }) =>
            h.a
              .key(id)
              .class("ui-section-tab")
              .attrs({ href, "aria-current": id === config.current ? "page" : undefined })
              .children(label),
          ),
        )
    : h.div
        .class("ui-section-tabs")
        .attrs({ role: "group", "aria-label": config.label })
        .children(
          config.buttons.map(({ id, label, onSelect }) =>
            h.button
              .key(id)
              .class("ui-section-tab")
              .attrs({ type: "button", "aria-pressed": id === config.current ? "true" : "false" })
              .on("click", onSelect)
              .children(label),
          ),
        );
