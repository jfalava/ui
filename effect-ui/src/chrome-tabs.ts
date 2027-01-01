import Add01Icon from "@hugeicons/core-free-icons/Add01Icon";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import HistoryIcon from "@hugeicons/core-free-icons/HistoryIcon";
import LayoutTwoColumnIcon from "@hugeicons/core-free-icons/LayoutTwoColumnIcon";
import MoreHorizontalIcon from "@hugeicons/core-free-icons/MoreHorizontalIcon";
import PinIcon from "@hugeicons/core-free-icons/PinIcon";
import Search01Icon from "@hugeicons/core-free-icons/Search01Icon";
import SquareLock01Icon from "@hugeicons/core-free-icons/SquareLock01Icon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import { Effect, Struct } from "effect";
import { Mount, View } from "effect/ui";
import { Html } from "effect/ui/html";
import { ContextMenu, ListNavigation, Popover, Tabs } from "effect/ui/kit";
import { resolveMod, ShortcutHint } from "./hotkeys.ts";
import type { HotkeyChord } from "./hotkeys.ts";
import { flag, Icon, visuallyHidden } from "./parts.ts";
import type { IconData } from "./parts.ts";
import type { Collection } from "./workspace.ts";

/** Targets for focus commands after dismissal, rename and list navigation. */
export const StripTab = Html.ref("StripTab", "button");
export const TabListPick = Html.ref("TabListPick", "button");
export const TabListSearch = Html.ref("TabListSearch", "input");
const menuPrefix = "tab-menu-";
const keyboardPrefix = "tab-key-";
const collectionPrefix = "collection-menu-";
export const collectionMenuAnchor = (id: string) => `${collectionPrefix}${id}`;
export const tabMenuAnchor = (id: string) => `${menuPrefix}${id}`;

const SelectOnMount = Mount.make("SelectOnMount", {}, (input: HTMLInputElement) =>
  Effect.callback<never>(() => {
    input.focus({ preventScroll: true });
    input.select();
  }),
);

/**
 * iOS answers a long press on a tab, which can't be selected, by selecting the nearest text that
 * can, wherever it is on the page. So while a finger holds a tab, nothing on the page can be.
 * Returns its cleanup.
 */
const holdSelection = (strip: HTMLElement) => {
  const { style } = strip.ownerDocument.documentElement;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const release = () => {
    clearTimeout(timer);
    style.removeProperty("-webkit-user-select");
  };
  // iOS can still select just after the finger lifts.
  const lift = () => {
    clearTimeout(timer);
    timer = setTimeout(release, 300);
  };
  const press = ({ target }: TouchEvent) => {
    if (!(target instanceof Element) || !target.closest(".ui-strip-tab, .ui-tab-collection")) {
      return;
    }
    clearTimeout(timer);
    style.setProperty("-webkit-user-select", "none");
    // On the target, which gets them even if it leaves the page during the press.
    target.addEventListener("touchend", lift, { once: true });
    target.addEventListener("touchcancel", lift, { once: true });
  };
  // Captured, because the context menu's own listener stops the event on its way up.
  const options = { capture: true, passive: true };
  strip.addEventListener("touchstart", press, options);
  return () => {
    strip.removeEventListener("touchstart", press, options);
    release();
  };
};

/** Reveal a selection without moving focus. During a drag the pointer owns the scroll position. */
const TabStrip = Mount.make("TabStrip", {}, (strip: HTMLElement) =>
  Effect.callback<never>(() => {
    const stopHolding = holdSelection(strip);
    if (typeof ResizeObserver === "undefined") {
      return Effect.sync(stopHolding);
    }
    const edges = (lane: HTMLElement) => {
      lane.toggleAttribute("data-scroll-left", lane.scrollLeft > 1);
      lane.toggleAttribute(
        "data-scroll-right",
        lane.scrollWidth - lane.clientWidth - lane.scrollLeft > 1,
      );
    };
    let pins: HTMLElement | null = null;
    const scrolled = (event: Event) => {
      if (event.target === strip) {
        edges(strip);
      } else if (pins && event.target === pins) {
        edges(pins);
      }
    };
    const reveal = () => {
      const next = strip.querySelector<HTMLElement>(".ui-strip-pins");
      if (pins !== next) {
        if (pins) {
          observer.unobserve(pins);
        }
        pins = next;
        if (pins) {
          observer.observe(pins);
        }
      }
      if (pins && !strip.hasAttribute("data-dragging")) {
        // Always measure with labels. A compact dock can remove the very overflow that
        // triggered it, which would otherwise cause a resize loop.
        pins.removeAttribute("data-compact");
        pins.toggleAttribute(
          "data-compact",
          strip.scrollWidth > strip.clientWidth + 1 || pins.scrollWidth > pins.clientWidth + 1,
        );
      }
      const width = pins?.offsetWidth ?? 0;
      strip.style.setProperty("--pin-width", `${width}px`);
      edges(strip);
      if (pins) {
        edges(pins);
      }
      // Arrow keys move focus before Enter changes the selection. The browser's default
      // reveal doesn't account for the sticky pins covering the left side of the strip.
      const item =
        strip.querySelector(":focus-visible")?.closest(".ui-strip-item, .ui-tab-collection") ??
        strip.querySelector('[aria-selected="true"]')?.parentElement;
      if (!item || strip.hasAttribute("data-dragging")) {
        return;
      }
      const lane = pins?.contains(item) ? pins : strip;
      const bounds = lane.getBoundingClientRect();
      const left = bounds.left + (lane === strip ? width : 0);
      const tab = item.getBoundingClientRect();
      const { paddingLeft, scrollPaddingLeft } = getComputedStyle(lane);
      const inset = Math.min(
        Number.parseFloat(scrollPaddingLeft) || Number.parseFloat(paddingLeft),
        Math.max(0, (bounds.right - left - tab.width) / 2),
      );
      if (tab.left < left + inset || tab.width > bounds.right - left) {
        lane.scrollLeft += tab.left - left - inset;
      } else if (tab.right > bounds.right - inset) {
        lane.scrollLeft += tab.right - bounds.right + inset;
      }
    };
    let frame = 0;
    let speed = 0;
    let scrolling = strip;
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const advance = () => {
      const was = scrolling.scrollLeft;
      scrolling.scrollLeft += speed;
      frame = scrolling.scrollLeft === was ? 0 : requestAnimationFrame(advance);
    };
    const drag = (event: DragEvent) => {
      if (
        !strip.hasAttribute("data-dragging") ||
        !(event.target instanceof Node) ||
        !strip.contains(event.target)
      ) {
        stop();
        return;
      }
      scrolling = pins?.contains(event.target) ? pins : strip;
      const bounds = scrolling.getBoundingClientRect();
      const left =
        event.clientX - bounds.left - (scrolling === strip ? (pins?.offsetWidth ?? 0) : 0);
      const right = bounds.right - event.clientX;
      const edge = Math.min(40, (left + right) / 4);
      speed = Math.max(0, edge - Math.min(left, right)) * (left < right ? -0.24 : 0.24);
      if (!speed) {
        stop();
      } else if (!frame) {
        frame = requestAnimationFrame(advance);
      }
    };
    const focus = (event: FocusEvent) => {
      if (event.target instanceof Element && event.target.matches(":focus-visible")) {
        reveal();
      }
    };
    // Moving between a label and its SVG can fire enter/leave without a dragover.
    const leave = (event: DragEvent) => {
      if (!(event.relatedTarget instanceof Node) || !strip.contains(event.relatedTarget)) {
        stop();
      }
    };
    strip.addEventListener("focusin", focus);
    strip.addEventListener("scroll", scrolled, true);
    window.addEventListener("dragenter", drag, true);
    window.addEventListener("dragover", drag, true);
    window.addEventListener("dragend", stop, true);
    window.addEventListener("drop", stop, true);
    strip.addEventListener("dragleave", leave);
    const observer = new ResizeObserver(reveal);
    observer.observe(strip);
    const bar = strip.closest(".ui-strip-bar");
    if (bar) {
      observer.observe(bar);
    }
    const selection = new MutationObserver(reveal);
    selection.observe(strip, {
      subtree: true,
      attributeFilter: ["aria-selected", "data-dragging"],
      childList: true,
    });
    return Effect.sync(() => {
      stop();
      strip.removeEventListener("focusin", focus);
      strip.removeEventListener("scroll", scrolled, true);
      window.removeEventListener("dragenter", drag, true);
      window.removeEventListener("dragover", drag, true);
      window.removeEventListener("dragend", stop, true);
      window.removeEventListener("drop", stop, true);
      strip.removeEventListener("dragleave", leave);
      observer.disconnect();
      selection.disconnect();
      stopHolding();
    });
  }),
);

/** A strip entry owns a panel. A split panel still has only one strip entry and list row. */
export type ChromeTab<M, R = never> = Readonly<{
  id: string;
  name?: string | undefined;
  focus: string;
  pages: ReadonlyArray<Readonly<{ id: string; label: string; locked?: boolean | undefined }>>;
  mark?: View.Content<M> | false | undefined;
  panel: () => View.Content<M, R>;
  onClose: M;
  onListClose?: M;
  /** Pinned entries replace both quick-close actions with Unpin. */
  pin?: Readonly<{ label: string; unpin: string; onUnpin: M }> | undefined;
  /** Adjacent tabs with the same collection share one disclosure button. */
  collection?: (Collection & Readonly<{ onToggle: M; label: string }>) | undefined;
}>;

export type ChromeTabsConfig<M, R = never> = Readonly<{
  entries: ReadonlyArray<ChromeTab<M, R>>;
  active: string;
  leading?: ReadonlyArray<View.Content<M>>;
  trailing?: ReadonlyArray<View.Content<M>>;
  /** Register a size observer on the panel area. */
  stageMount?: Mount.Issued<M, never, HTMLElement, never>;
  labels: Readonly<{
    tabs: string;
    locked: string;
    unsplit: (label: string) => string;
    close: (label: string) => string;
    closeNamed: (label: string) => string;
    closeTitle: string;
    closeIcon?: IconData;
  }>;
  onSelect: (group: string) => M;
  onFocus: (page: string) => M;
  onUnsplit: (group: string) => M;
  newTab: Readonly<{
    label: string;
    title: string;
    shortcut?: string;
    message: M;
    disabled: boolean;
  }>;
  list: Readonly<{
    label: string;
    title: string;
    shortcut?: string;
    open: boolean;
    onOpen: M;
    onClose: M;
    onPick: (group: string) => M;
    initialFocus?: boolean;
    /** Direct group actions and an optional shortcut below the list on small screens. */
    collectionActions?: (name: string) => string;
    footer?: View.Content<M> | undefined;
    /** Visible rows are open tabs in strip order, then recently closed tabs. */
    onMove: (from: number, key: string) => M;
    /** Closed IDs must be distinct from open IDs. Search and onPick cover both. */
    recent?: Readonly<{
      label: string;
      reopen: (name: string) => string;
      entries: ReadonlyArray<
        Pick<ChromeTab<M, R>, "id" | "name" | "pages" | "mark"> &
          Readonly<{
            unavailable?: string | undefined;
            detail?: string | undefined;
            collection?: Pick<Collection, "name" | "color"> | undefined;
          }>
      >;
    }>;
    search?:
      | Readonly<{
          label: string;
          clear: string;
          empty: string;
          query: string;
          matches: ReadonlySet<string>;
          onInput: (query: string) => M;
        }>
      | undefined;
  }>;
  menu?: Readonly<{
    target: Readonly<{ group: string; fromKeyboard: boolean; whole?: boolean | undefined }> | null;
    items: ReadonlyArray<
      Readonly<{
        value: string;
        label: string;
        icon?: IconData;
        disabled: boolean;
        message: M | undefined;
        shortcut?: HotkeyChord | undefined;
        separatorBefore?: boolean;
      }>
    >;
    showKeys: boolean;
    onOpen: (group: string, fromKeyboard: boolean) => M;
    onOpenCollection?: (first: string) => M;
    onClose: M;
  }>;
  rename?: Readonly<{
    label: string;
    editing: Readonly<{ group: string; draft: string }> | null;
    maxLength: number;
    onInput: (text: string) => M;
    onSave: (refocus: boolean) => M;
    onCancel: M;
  }>;
  drag?: Readonly<{
    types: Readonly<{ tab: string; group: string; section: string }>;
    dragging: Readonly<{ group: string | null; whole?: boolean | undefined }> | null;
    /** A disclosure carries its first tab's id, never a pane id. */
    collection?: Readonly<{
      type: string;
      description: string;
      onStart: (id: string) => M;
      onPlace: (name: string, beside: string | null, after: boolean) => M;
    }>;
    sectionDrop: boolean;
    hint: Readonly<{ group: string; after: boolean }> | null;
    onStart: (group: string, tab: string | null) => M;
    onEnd: M;
    onHover: (group: string, after: boolean) => M;
    onLeave: (group: string) => M;
    onDrop: (
      drop: Readonly<{
        beside: string | null;
        after: boolean;
        tab: string | null;
        group: string | null;
        section: string | null;
      }>,
    ) => M;
  }>;
}>;

const tabName = (entry: Pick<ChromeTab<never>, "name" | "pages">) =>
  entry.name ?? entry.pages.map((page) => page.label).join(" · ");

const tabList = <M, R>(
  h: Html.H<M>,
  { entries, active, list, labels, menu }: ChromeTabsConfig<M, R>,
) => {
  const { search, recent } = list;
  const matches = ({ id }: { id: string }) => !search || search.matches.has(id);
  const open = entries.filter(matches);
  const closed = recent?.entries.filter(matches) ?? [];
  const first = open[0] ?? closed[0];
  const row = (entry: (typeof closed)[number], index: number) => {
    const tab = open[index];
    const name = tabName(entry);
    const label = !tab && recent ? recent.reopen(name) : name;
    const detail =
      entry.unavailable ??
      entry.detail ??
      ([entry.collection?.name, entry.name && entry.pages.map((page) => page.label).join(" · ")]
        .filter(Boolean)
        .join(" · ") ||
        undefined);
    const selected = entry.id === active;
    const firstMember =
      tab?.collection && entries.find((item) => item.collection?.name === tab.collection?.name);
    return h.li
      .key(entry.id)
      .class("ui-tab-list-item")
      .attr("data-active", flag(selected))
      .children(
        h.button
          .attrs({
            type: "button",
            "aria-current": selected ? "page" : undefined,
            "aria-disabled": entry.unavailable ? "true" : undefined,
            title: detail ? `${label}\n${detail}` : label,
            "aria-label": label,
            "aria-description": tab?.pin
              ? [tab.pin.label, detail].filter(Boolean).join(". ")
              : detail,
          })
          .class("ui-tab-list-pick")
          .ref(TabListPick.at(entry.id))
          .on("click", () => (entry.unavailable ? undefined : list.onPick(entry.id)))
          .on(
            "keydown",
            (event) => (ListNavigation.isKey(event) ? list.onMove(index, event.key) : undefined),
            { preventDefault: true },
          )
          .children(
            entry.pages.length > 1
              ? Icon(h, LayoutTwoColumnIcon, "ui-icon-sm ui-tab-list-split")
              : entry.mark,
            h.span
              .class("ui-tab-list-label")
              .children(
                h.span.children(name),
                detail &&
                  h.small
                    .attr(
                      "data-group-color",
                      entry.collection && !entry.unavailable
                        ? (entry.collection.color ?? "plum")
                        : undefined,
                    )
                    .children(detail),
              ),
            selected && Icon(h, Tick02Icon, "ui-icon-sm"),
            !tab && Icon(h, HistoryIcon, "ui-icon-sm"),
          ),
        firstMember?.collection &&
          list.collectionActions &&
          menu?.onOpenCollection &&
          h.button
            .class("ui-tab-list-close ui-tab-list-actions")
            .attrs({
              type: "button",
              "aria-haspopup": "menu",
              "aria-label": list.collectionActions(firstMember.collection.name),
            })
            .on("click", menu.onOpenCollection(firstMember.id))
            .children(Icon(h, MoreHorizontalIcon, "ui-icon-sm")),
        tab &&
          h.button
            .attrs({
              type: "button",
              "aria-label": tab.pin?.unpin ?? labels.closeNamed(name),
              title: tab.pin?.unpin ?? labels.closeTitle,
              "data-pinned": flag(Boolean(tab.pin)),
            })
            .class("ui-tab-list-close")
            .on("click", tab.pin ? tab.pin.onUnpin : (tab.onListClose ?? tab.onClose))
            .children(
              Icon(h, tab.pin ? PinIcon : (labels.closeIcon ?? Cancel01Icon), "ui-icon-xs"),
            ),
      );
  };
  return Popover(h, {
    key: "tab-list",
    props: {
      open: list.open,
      initialFocus: list.initialFocus ?? true,
      side: "bottom",
      align: "end",
      sideOffset: 6,
      collisionPadding: 8,
    },
    onEmit: {
      RequestedOpen: () => list.onOpen,
      RequestedClose: () => list.onClose,
      Settled: () => undefined,
    },
    view: (popover) =>
      h.div.class("ui-contents").children(
        popover
          .trigger({
            element: h.button
              .attrs({
                type: "button",
                title: list.title,
                "aria-label": list.label,
                "aria-keyshortcuts": list.shortcut,
              })
              .class("ui-icon-button ui-tab-list-trigger"),
          })
          .children(
            Icon(h, ArrowDown01Icon, "ui-icon-sm"),
            h.span
              .class("ui-tab-count")
              .attr("aria-hidden", "true")
              .children(String(entries.length)),
          ),
        popover.portal(h.div)?.children(
          popover
            .positioner(h.div)
            .class("ui-tab-list-positioner")
            .children(
              popover
                .popup(h.div)
                .class("ui-tab-list")
                .children(
                  popover
                    .title(h.h2)
                    .class("ui-tab-list-title")
                    .attr("style", search && visuallyHidden)
                    .children(list.label),
                  search &&
                    h.div.class("ui-tab-list-search").children(
                      Icon(h, Search01Icon, "ui-icon-sm"),
                      h.input
                        .ref(TabListSearch)
                        .attrs({
                          type: "text",
                          role: "searchbox",
                          enterkeyhint: "search",
                          placeholder: search.label,
                          "aria-label": search.label,
                          autocomplete: "off",
                          spellcheck: "false",
                        })
                        .value(search.query)
                        .on("input", ({ value }) => search.onInput(value))
                        .on(
                          "keydown",
                          (event) => {
                            if (!first || event.composing) {
                              return undefined;
                            }
                            if (event.key === "Enter" && (open.length || !closed[0]?.unavailable)) {
                              return list.onPick(first.id);
                            }
                            return ListNavigation.isKey(event) &&
                              (event.key === "ArrowDown" || event.key === "ArrowUp")
                              ? list.onMove(0, event.key === "ArrowUp" ? "End" : "Home")
                              : undefined;
                          },
                          { preventDefault: true },
                        ),
                      h.span
                        .attr("role", "status")
                        .children(
                          search.query.trim() === ""
                            ? String(entries.length)
                            : `${open.length + closed.length} / ${entries.length + (recent?.entries.length ?? 0)}`,
                        ),
                      search.query !== "" &&
                        h.button
                          .class("ui-tab-list-clear")
                          .attrs({
                            type: "button",
                            "aria-label": search.clear,
                            title: search.clear,
                          })
                          .on("click", search.onInput(""))
                          .children(Icon(h, Cancel01Icon, "ui-icon-xs")),
                    ),
                  search && !first && h.p.class("ui-tab-list-empty").children(search.empty),
                  h.div
                    .class("ui-tab-list-items")
                    .children(
                      open.length > 0 && h.ul.children(open.map(row)),
                      recent &&
                        closed.length > 0 &&
                        h.h3.class("ui-tab-list-recent").children(recent.label),
                      recent &&
                        closed.length > 0 &&
                        h.ul
                          .attr("aria-label", recent.label)
                          .children(closed.map((entry, index) => row(entry, open.length + index))),
                    ),
                  list.footer,
                ),
            ),
        ),
      ),
  });
};

/** Controlled browser tabs. The caller owns navigation, menu policy and all drag state. */
export const ChromeTabs = <M, R = never>(h: Html.H<M>, config: ChromeTabsConfig<M, R>) => {
  const { entries, active, labels, menu, rename, drag, newTab } = config;
  const target = entries.find((entry) => entry.id === menu?.target?.group);
  const menuCollection = menu?.target?.whole ? target?.collection : undefined;
  const button = (className: string, label: string, data: IconData, message: M) =>
    h.button
      .class(className)
      .attrs({ type: "button", "aria-label": label, title: label })
      .on("click", message)
      .children(Icon(h, data, "ui-icon-sm"));
  const lockMark = () =>
    h.span
      .attrs({ role: "img", "aria-label": labels.locked, title: labels.locked })
      .children(Icon(h, SquareLock01Icon, "ui-icon-xs"));
  const accepts = drag ? [drag.types.tab, drag.types.group, drag.types.section] : [];
  const whole = drag?.dragging?.whole ? drag.collection : undefined;
  const movingName = whole && entries.find((e) => e.id === drag?.dragging?.group)?.collection?.name;
  if (whole) {
    accepts.push(whole.type);
  }
  const drop = (beside: string | null, after: boolean, data: Readonly<Record<string, string>>) => {
    if (whole) {
      return movingName && data[whole.type] === drag?.dragging?.group
        ? whole.onPlace(movingName, beside, after)
        : undefined;
    }
    return drag?.onDrop({
      beside,
      after,
      tab: data[drag.types.tab] ?? null,
      group: data[drag.types.group] ?? null,
      section: data[drag.types.section] ?? null,
    });
  };
  const dragging = flag(Boolean(drag?.dragging));
  const add = h.button.class("ui-icon-button ui-strip-new").attrs({
    type: "button",
    "aria-label": newTab.label,
    title: newTab.title,
    "aria-keyshortcuts": newTab.shortcut,
    "data-section-drop": flag(drag?.sectionDrop === true),
  });
  const visible = (entry: ChromeTab<M, R>) => !entry.collection?.collapsed || entry.id === active;
  // Snap the marker to a visible edge, including when only the disclosure remains.
  const hint = drag?.hint;
  const neighbor = whole && entries.find((e) => e.id === hint?.group)?.collection?.name;
  const lastVisible = neighbor
    ? entries.findLast((e) => e.collection?.name === neighbor && visible(e))
    : undefined;
  const position = hint ? (hint.after ? "after" : "before") : undefined;
  const markedTab = neighbor
    ? neighbor !== movingName && hint?.after && lastVisible?.id
    : hint?.group;
  return Tabs(h, {
    props: {
      value: active,
      tabs: entries.filter(visible).map(({ id }) => ({ value: id })),
      keepMounted: true,
    },
    onEmit: { Selected: ({ value }) => config.onSelect(value) },
    view: (tabs) => {
      // Folded tabs leave the arrow-key order, but keep their live panel and scroll position.
      const panels = entries.map((entry) => {
        const element = h.section.key(entry.id).class("ui-group");
        const panel = visible(entry)
          ? tabs.panel({ element, value: entry.id })
          : element.attr("hidden", "");
        return { entry, panel };
      });
      // The kit points each tab at its panel, but can't reach the tabs inside the ContextMenu.
      const panelIds = new Map(
        panels.map(({ entry, panel }) => [entry.id, panel && View.build(panel, []).attrs["id"]]),
      );
      type Item = ReturnType<typeof h.div.key>;
      const strip = (trigger?: (item: Item) => Item) => {
        const list = tabs
          .list(h.div.class("ui-strip"))
          .onMount(TabStrip())
          .attrs({
            "aria-label": labels.tabs,
            "data-dragging": dragging,
            "data-moving-collection": flag(Boolean(whole)),
          });
        const items = entries.flatMap((entry, index) => {
          const { id, pages, name, pin, collection } = entry;
          let heading;
          if (collection && collection.name !== entries[index - 1]?.collection?.name) {
            const members = entries.filter((other) => other.collection?.name === collection.name);
            const last = members.at(-1) ?? entry;
            const handle = drag?.collection;
            const afterHeading = (x: number, width: number) =>
              !whole || (!members.some(visible) && x > width / 2);
            const mark =
              neighbor === collection.name &&
              neighbor !== movingName &&
              (!hint?.after || !lastVisible);
            let toggle = h.button
              .key(`collection:${collection.name}`)
              .class("ui-tab-collection")
              .style({ viewTransitionName: `collection-${id}` })
              .attrs({
                type: "button",
                "aria-expanded": collection.collapsed ? "false" : "true",
                "aria-label": collection.label,
                title: handle ? `${collection.label}\n${handle.description}` : collection.label,
                "data-group-color": collection.color ?? "plum",
                "data-moving": flag(movingName === collection.name),
                "data-drop-position": mark ? position : undefined,
                "data-drop": flag(!whole && hint?.group === last.id && hint.after),
              })
              .on("click", collection.onToggle);
            if (trigger && menu?.onOpenCollection) {
              const anchor = collectionMenuAnchor(id);
              // Put the kit's long-press and keyboard handlers on the disclosure itself.
              const context = trigger(h.div.key(anchor).attr("id", anchor));
              toggle = toggle
                .attr("id", anchor)
                .attr("aria-haspopup", "menu")
                .forward((node) => ({
                  ...View.build(node, []),
                  owned: [...node.owned, ...context.owned],
                }));
            }
            if (drag && handle) {
              toggle = toggle
                .draggable({ [handle.type]: id }, { effectAllowed: "move" })
                .on("dragstart", handle.onStart(id))
                .on("dragend", drag.onEnd)
                .attr("aria-description", handle.description)
                .attr("aria-keyshortcuts", "Alt+Shift+ArrowLeft Alt+Shift+ArrowRight")
                .on(
                  "keydown",
                  ({ alt, shift, key }) => {
                    if (!alt || !shift || (key !== "ArrowLeft" && key !== "ArrowRight")) {
                      return undefined;
                    }
                    const right = key === "ArrowRight";
                    const target = entries[right ? index + members.length : index - 1];
                    return target && !target.pin
                      ? handle.onPlace(collection.name, target.id, right)
                      : undefined;
                  },
                  { preventDefault: true },
                );
            }
            heading = (
              drag
                ? toggle
                    .dropTarget({ accepts, dropEffect: "move" })
                    .on("dragover", ({ x, width }) => drag.onHover(last.id, afterHeading(x, width)))
                    .on("dragleave", drag.onLeave(last.id))
                    .on("drop", ({ x, width, data }) => drop(last.id, afterHeading(x, width), data))
                : toggle
            ).children(
              Icon(h, ArrowDown01Icon, "ui-icon-xs"),
              h.span.children(collection.name),
              h.small.children(String(members.length)),
            );
          }
          if (!visible(entry)) {
            return [heading];
          }
          // Cross the midpoint once per run rather than flipping at every tab.
          const afterTab = (x: number, width: number) => {
            if (!whole || !collection || collection.collapsed) {
              return x > width / 2;
            }
            const members = entries.filter((other) => other.collection?.name === collection.name);
            return members.indexOf(entry) + x / width > members.length / 2;
          };
          const split = pages.length > 1;
          const tab = split || pin ? null : (pages[0]?.id ?? null);
          const label = pages.map((page) => page.label).join(" · ");
          const draft = rename?.editing?.group === id ? rename.editing.draft : undefined;
          const item = h.div.key(id).class("ui-strip-item");
          const base = (
            trigger ? trigger(item.attrs({ id: tabMenuAnchor(id), tabindex: "-1" })) : item
          )
            .style({
              "--pages": String(pages.length),
              "--strip-name": `strip-${id}`,
              // An inactive single page shares its transition name with the pane it docks into.
              viewTransitionName: tab === null || id === active ? `strip-${id}` : `pane-${tab}`,
            })
            .attrs({
              "data-drop-position": markedTab === id ? position : undefined,
              "data-moving": flag(
                whole ? movingName === collection?.name : drag?.dragging?.group === id,
              ),
              "data-menu-target": flag(!menuCollection && entry === target),
              "data-collection": collection?.name,
              "data-group-color": collection && (collection.color ?? "plum"),
            })
            .on(
              "mousedown",
              ({ button }) =>
                button === 1 && !pin && draft === undefined ? entry.onClose : undefined,
              { preventDefault: true },
            );
          const content = (
            drag
              ? base
                  .draggable(
                    tab === null
                      ? { [drag.types.group]: id }
                      : { [drag.types.group]: id, [drag.types.tab]: tab },
                    { effectAllowed: "move" },
                  )
                  .attr("draggable", draft === undefined ? "true" : "false")
                  .on("dragstart", drag.onStart(id, tab))
                  .on("dragend", drag.onEnd)
                  .dropTarget({ accepts, dropEffect: "move" })
                  .on("dragover", ({ x, width }) => drag.onHover(id, afterTab(x, width)))
                  .on("dragleave", drag.onLeave(id))
                  .on("drop", ({ x, width, data }) => drop(id, afterTab(x, width), data))
              : base
          ).children(
            split &&
              button(
                "ui-strip-unsplit",
                labels.unsplit(label),
                LayoutTwoColumnIcon,
                config.onUnsplit(id),
              ),
            rename && draft !== undefined
              ? h.input
                  .class("ui-strip-rename")
                  .attrs({
                    type: "text",
                    "aria-label": rename.label,
                    placeholder: label,
                    maxlength: String(rename.maxLength),
                    autocomplete: "off",
                    spellcheck: "false",
                  })
                  .value(draft)
                  .onMount(SelectOnMount())
                  .on("input", ({ value }) => rename.onInput(value))
                  .on(
                    "keydown",
                    ({ key, composing }) =>
                      composing
                        ? undefined
                        : key === "Enter"
                          ? rename.onSave(true)
                          : key === "Escape"
                            ? rename.onCancel
                            : undefined,
                    { preventDefault: true },
                  )
                  .on("blur", rename.onSave(false))
              : tabs
                  .tab({ element: h.button.class("ui-strip-tab"), value: id })
                  .ref(StripTab.at(id))
                  .attrs({
                    title: name === undefined ? label : `${name}\n${label}`,
                    "aria-controls": panelIds.get(id),
                    "aria-description": pin?.label ?? collection?.name,
                  })
                  .forward((node) => {
                    // Effect dispatches keydown only to the innermost handler. Share the
                    // menu's key handler with Tabs so opening also resets its typeahead.
                    if (!trigger || rename?.editing) {
                      return node;
                    }
                    const key = trigger(h.div.key(id).attr("id", `${keyboardPrefix}${id}`));
                    const button = View.build(node, []);
                    return {
                      ...button,
                      owned: [
                        ...node.owned,
                        ...key.owned.map((layer) => ({
                          ...layer,
                          mount: undefined,
                          handlers: Struct.pick(layer.handlers, ["keydown"]),
                          eventOptions: Struct.pick(layer.eventOptions, ["keydown"]),
                        })),
                      ],
                    };
                  })
                  .children(
                    ...(name !== undefined
                      ? [
                          h.span
                            .key("name")
                            .class("ui-strip-label")
                            .children(
                              pages.some((page) => page.locked) ? lockMark() : !split && entry.mark,
                              h.span.children(name),
                            ),
                        ]
                      : pages.flatMap((page, index) => [
                          ...(index === 0
                            ? []
                            : [
                                h.span
                                  .key(`rule-${page.id}`)
                                  .class("ui-strip-rule")
                                  .attr("aria-hidden", "true"),
                              ]),
                          h.span
                            .key(page.id)
                            .class("ui-strip-label")
                            .attr("data-focused", flag(split && page.id === entry.focus))
                            .on("click", config.onFocus(page.id))
                            .children(
                              page.locked ? lockMark() : !split && entry.mark,
                              h.span.children(page.label),
                            ),
                        ])),
                  ),
            pin
              ? button("ui-strip-pin", pin.unpin, PinIcon, pin.onUnpin)
              : button(
                  "ui-strip-close",
                  labels.close(name ?? label),
                  labels.closeIcon ?? Cancel01Icon,
                  entry.onClose,
                ),
          );
          return heading ? [heading, content] : [content];
        });
        const firstRegular = entries.findIndex((entry) => !entry.pin);
        const pinned = firstRegular < 0 ? entries.length : firstRegular;
        return (
          drag
            ? list
                .dropTarget({ accepts, dropEffect: "move" })
                .on("drop", ({ data }) => drop(null, true, data))
            : list
        ).children(
          pinned > 0 &&
            h.div
              .key("pinned-tabs")
              .class("ui-strip-dock")
              .children(h.div.class("ui-strip-pins").children(items.slice(0, pinned))),
          items.slice(pinned),
        );
      };
      return tabs.root(h.div.class("ui-tabs-root")).children(
        h.header.class("ui-strip-bar").children(
          ...(config.leading ?? []),
          !menu
            ? strip()
            : ContextMenu(h, {
                key: "tab-menu",
                props: {
                  open: target !== undefined,
                  disabled: Boolean(rename?.editing),
                  finalFocus: !rename?.editing,
                  anchor:
                    target &&
                    (menuCollection ? collectionMenuAnchor(target.id) : tabMenuAnchor(target.id)),
                  sideOffset: 5,
                  alignOffset: 0,
                  collisionPadding: 8,
                  items: menu.items.map(({ value, label, disabled }) => ({
                    value,
                    label,
                    disabled,
                  })),
                },
                onEmit: {
                  RequestedOpen: ({ triggerId }) => {
                    if (triggerId?.startsWith(collectionPrefix)) {
                      return menu.onOpenCollection?.(triggerId.slice(collectionPrefix.length));
                    }
                    const keyboard = triggerId?.startsWith(keyboardPrefix) === true;
                    const prefix = keyboard ? keyboardPrefix : menuPrefix;
                    return triggerId?.startsWith(prefix)
                      ? menu.onOpen(triggerId.slice(prefix.length), keyboard)
                      : undefined;
                  },
                  RequestedClose: () => menu.onClose,
                  Picked: ({ value }) => menu.items.find((entry) => entry.value === value)?.message,
                  Highlighted: () => undefined,
                  Settled: () => undefined,
                },
                view: (context) =>
                  h.div.class("ui-contents").children(
                    strip((item) => context.trigger(item)),
                    context
                      .positioner(h.div)
                      .class("ui-menu-positioner")
                      .children(
                        context
                          .popup(h.div)
                          .class("ui-menu-popup ui-tab-menu")
                          .attr("aria-label", menuCollection?.name ?? (target && tabName(target)))
                          .children(
                            menuCollection &&
                              h.div
                                .class("ui-tab-list-recent ui-collection-title")
                                .attr("data-group-color", menuCollection.color ?? "plum")
                                .children(menuCollection.name),
                            menu.items.flatMap((item) => [
                              item.separatorBefore &&
                                context.separator(
                                  h.div.key(`${item.value}-rule`).class("ui-menu-separator"),
                                ),
                              context
                                .item({
                                  element: h.div.key(item.value).class("ui-menu-option"),
                                  value: item.value,
                                })
                                .attr(
                                  "aria-keyshortcuts",
                                  item.shortcut && resolveMod(item.shortcut),
                                )
                                .children(
                                  item.icon && Icon(h, item.icon, "ui-icon-sm"),
                                  h.span.class("ui-menu-option-label").children(item.label),
                                  item.shortcut &&
                                    menu.showKeys &&
                                    ShortcutHint(h, item.shortcut, "muted"),
                                ),
                            ]),
                          ),
                      ),
                  ),
              }),
          (drag
            ? add
                .dropTarget({ accepts: [drag.types.section], dropEffect: "move" })
                .on("drop", ({ data }) => drop(null, true, data))
            : add
          )
            .disabled(newTab.disabled)
            .on("click", newTab.message)
            .children(Icon(h, Add01Icon, "ui-icon-sm")),
          tabList(h, config),
          ...(config.trailing ?? []),
        ),
        (config.stageMount ? h.main.onMount(config.stageMount) : h.main)
          .class("ui-stage")
          .attr("data-dragging", dragging)
          .children(panels.map(({ entry, panel }) => panel?.children(entry.panel()))),
      );
    },
  });
};
