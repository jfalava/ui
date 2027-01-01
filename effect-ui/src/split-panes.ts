import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import DragDropHorizontalIcon from "@hugeicons/core-free-icons/DragDropHorizontalIcon";
import SquareArrowUpRightIcon from "@hugeicons/core-free-icons/SquareArrowUpRightIcon";
import { Effect, Queue, Schema, Stream } from "effect";
import { Mount } from "effect/ui";
import type { View } from "effect/ui";
import { Html } from "effect/ui/html";

import { flag, Icon } from "./parts.ts";
import type { IconData } from "./parts.ts";
import { Divider, isSplit, Side, sideAt, Sizes, sizesOf } from "./workspace.ts";
import type { Group, Pane as Item } from "./workspace.ts";

export const minimum = { column: 320, row: 240 };
export const gutter = 8;
export type Space = { readonly width: number; readonly height: number };

export const dropAt = (x: number, y: number, width: number, height: number) => {
  const side = sideAt(x, y, width, height);
  const distance =
    side === "top" || side === "bottom" ? Math.min(y, height - y) : Math.min(x, width - x);
  return { side, span: distance <= 48 };
};

export const physicalAxis = (group: Group, axis: Divider["axis"]) =>
  group.rowsFirst ? (axis === "column" ? "row" : "column") : axis;

const dimensions = (group: Group, space: Space) => {
  const width = space.width - 2;
  const height = space.height - 1;
  return group.rowsFirst
    ? { outer: height, inner: width, outerMin: minimum.row, innerMin: minimum.column }
    : { outer: width, inner: height, outerMin: minimum.column, innerMin: minimum.row };
};

// The group shares its top border with the strip. A split also has an outer gutter.
const available = (span: number, count: number) => span - gutter * (count + 1);

export const fitsSplit = (group: Group, space: Space) => {
  const { outer, inner, outerMin, innerMin } = dimensions(group, space);
  const columns = group.columns.length;
  return (
    !isSplit(group) ||
    (available(outer, columns) >= columns * outerMin &&
      group.columns.every(({ length }) => available(inner, length) >= length * innerMin))
  );
};

// Pin undersized panes first, sharing the remaining pixels in the saved proportions.
// A restored workspace may be larger than the current screen. Keep every pane reachable.
const distribute = (weights: readonly number[], span: number, min: number) => {
  const total = available(span, weights.length);
  if (total <= min * weights.length) {
    return weights.map(() => Math.max(1, total / weights.length));
  }
  let remaining = total;
  const pixels = weights.map(() => 0);
  const order = [...weights.entries()].sort(([, a], [, b]) => a - b);
  for (const [at, [i, weight]] of order.entries()) {
    const sum = order.slice(at).reduce((a, [, w]) => a + w, 0);
    const size = Math.max(min, remaining * (weight / sum));
    pixels[i] = size;
    remaining -= size;
  }
  return pixels;
};

export const splitSizes = (group: Group, space: Space): Sizes => {
  const sizes = sizesOf(group);
  const { outer, inner, outerMin, innerMin } = dimensions(group, space);
  return {
    columns: distribute(sizes.columns, outer, outerMin),
    rows: sizes.rows.map((row) => distribute(row, inner, innerMin)),
  };
};

/** Project the moving frames without moving their underlying drop targets. */
export const paneBoxes = (group: Group, space: Space) => {
  const sizes = splitSizes(group, space);
  const boxes = new Map<string, { left: string; top: string; width: string; height: string }>();
  if (!isSplit(group)) {
    boxes.set(group.focus, { left: "0px", top: "0px", width: "100%", height: "100%" });
    return boxes;
  }
  let outer = gutter;
  group.columns.forEach((column, c) => {
    let inner = gutter;
    const band = sizes.columns[c] ?? 1;
    column.forEach((tab, r) => {
      const page = sizes.rows[c]?.[r] ?? 1;
      const [left, top, width, height] = group.rowsFirst
        ? [inner, outer, page, band]
        : [outer, inner, band, page];
      boxes.set(tab.id, {
        left: `${left}px`,
        top: `${top}px`,
        width: `${width}px`,
        height: `${height}px`,
      });
      inner += page + gutter;
    });
    outer += band + gutter;
  });
  return boxes;
};

export const StageSize = Schema.Struct({
  width: Schema.Finite,
  height: Schema.Finite,
  phone: Schema.Boolean,
});

/** Mount on the element containing the group panels. */
export const Stage = Mount.makeStream("Stage", {}, (node: HTMLElement) =>
  Stream.callback<typeof StageSize.Type>((queue) =>
    Effect.gen(function* () {
      if (typeof ResizeObserver === "undefined") {
        return;
      }
      const phone = matchMedia("(max-width: 47.99rem)");
      const measure = () =>
        Queue.offerUnsafe(queue, {
          width: node.clientWidth,
          height: node.clientHeight,
          phone: phone.matches,
        });
      const observer = new ResizeObserver(measure);
      observer.observe(node);
      phone.addEventListener("change", measure);
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          observer.disconnect();
          phone.removeEventListener("change", measure);
        }),
      );
    }),
  ),
);

export const Resizing = Schema.Struct({
  group: Schema.String,
  divider: Divider,
  start: Schema.Finite,
  initial: Sizes,
});
export type Resizing = typeof Resizing.Type;

const pairOf = (sizes: Sizes, divider: Divider) => {
  const weights = divider.axis === "column" ? sizes.columns : sizes.rows[divider.column];
  return [weights?.[divider.index] ?? 0, weights?.[divider.index + 1] ?? 0] as const;
};

/** Capture splitSizes at pointerdown. Moves are relative to that snapshot, not the previous move. */
export const dividerShare = (group: Group, resizing: Resizing, at: number) => {
  const [first, second] = pairOf(resizing.initial, resizing.divider);
  const total = first + second;
  if (total === 0) {
    return 0.5;
  }
  const axis = physicalAxis(group, resizing.divider.axis);
  const margin = Math.min(minimum[axis], total / 2);
  return Math.max(margin, Math.min(total - margin, first + at - resizing.start)) / total;
};

/** How far an arrow key moves a divider, in pixels. */
const keyStep = 20;

/** The pixels a key moves a divider along its axis, before dividerShare holds it to the minimums. */
const keyMove = (axis: Divider["axis"], key: string) => {
  switch (key) {
    case axis === "column" ? "ArrowLeft" : "ArrowUp":
      return -keyStep;
    case axis === "column" ? "ArrowRight" : "ArrowDown":
      return keyStep;
    case "Home":
      return -Infinity;
    case "End":
      return Infinity;
    default:
      return undefined;
  }
};

export const Pane = Html.ref("Pane", "section");

export const PaneHint = Schema.Struct({ target: Schema.String, side: Side, span: Schema.Boolean });
type Hint = typeof PaneHint.Type;
type Boundary = Readonly<{ group: string; divider: Divider }>;

export type SplitPanesConfig<M, T extends Item, R = never> = Readonly<{
  group: Group<T>;
  space: Space;
  resizing: Resizing | null;
  /** While dragging, keep hit targets still. Supply a proposed layout or a localized error on hover. */
  projecting: boolean;
  preview: Readonly<{ group: Group<T>; incoming: T; side: Side }> | string | undefined;
  label: (tab: T) => string;
  mark?: (tab: T) => View.Content<M>;
  content: (tab: T) => View.Input<M, R>;
  paper?: (tab: T) => string | undefined;
  actions?: (tab: T) => View.Input<M, R>;
  labels: Readonly<{
    resizeColumns: string;
    resizePages: string;
    resizeHint: string;
    minimum: Readonly<Record<Divider["axis"], string>>;
    dock: Readonly<Record<Side, (label: string) => string>>;
    fullColumn: string;
    inColumn: string;
    dragPage: (label: string) => string;
    separate: (label: string) => string;
    close: (label: string) => string;
  }>;
  tabType: string;
  externalTypes?: readonly string[];
  onFocus: (tab: T) => M;
  onDragStart: (tab: T) => M;
  onDragEnd: M;
  onHover: (hint: Hint) => M;
  onLeave: (target: string) => M;
  onDrop: (hint: Hint, data: Readonly<Record<string, string>>) => M;
  onSeparate: (tab: T) => M;
  onClose: (tab: T) => M;
  onPress: (event: Boundary & { readonly at: number }) => M;
  onMove: (at: number) => M;
  onRelease: M;
  /** From the keyboard or a double-click. Pass the share to `resize` with splitSizes' result. */
  onResize: (event: Boundary & { readonly share: number }) => M;
}>;

/** One group, controlled by the caller. Pane.at(id) addresses a focusable drop target. */
export const SplitPanes = <M, T extends Item, R>(
  h: Html.H<M>,
  config: SplitPanesConfig<M, T, R>,
) => {
  const { group, space, resizing, projecting, labels, tabType } = config;
  const sizes = splitSizes(group, space);
  const split = isSplit(group);
  const plan = projecting ? config.preview : undefined;
  const preview = typeof plan === "string" ? undefined : plan;
  const boxes = projecting ? paneBoxes(preview?.group ?? group, space) : undefined;
  const button = (label: string, icon: IconData, message: M) =>
    h.button
      .class("ui-pane-button")
      .attrs({ type: "button", "aria-label": label, title: label })
      .on("click", message)
      .children(Icon(h, icon, "ui-icon-sm"));

  const paneView = (tab: T, weight: number) => {
    const label = config.label(tab);
    return h.section
      .key(tab.id)
      .ref(Pane.at(tab.id))
      .class("ui-pane")
      .style({ flexGrow: String(weight) })
      .attrs({
        tabindex: "-1",
        "aria-label": label,
        "data-focused": flag(tab.id === group.focus),
        "data-split": flag(split),
      })
      .on("pointerdown", config.onFocus(tab))
      .on("focusin", config.onFocus(tab))
      .dropTarget({ accepts: [tabType, ...(config.externalTypes ?? [])], dropEffect: "move" })
      .on("dragover", ({ x, y, width, height }) =>
        config.onHover({ target: tab.id, ...dropAt(x, y, width, height) }),
      )
      .on("dragleave", config.onLeave(tab.id))
      .on("drop", ({ data, x, y, width, height }) =>
        config.onDrop({ target: tab.id, ...dropAt(x, y, width, height) }, data),
      )
      .children(
        h.div
          .class("ui-pane-frame")
          .style({
            ...boxes?.get(tab.id),
            viewTransitionName: `pane-${tab.id}`,
            opacity: preview?.incoming.id === tab.id ? "0" : "1",
          })
          .children(
            split &&
              h.div.class("ui-pane-handle").children(
                h.span
                  .class("ui-pane-grip")
                  .attr("title", labels.dragPage(label))
                  .draggable({ [tabType]: tab.id }, { effectAllowed: "move" })
                  .on("dragstart", config.onDragStart(tab))
                  .on("dragend", config.onDragEnd)
                  .children(
                    h.span
                      .class("ui-pane-label")
                      .children(
                        config.mark?.(tab) ?? Icon(h, DragDropHorizontalIcon, "ui-icon-xs"),
                        h.span.children(label),
                      ),
                  ),
                config.actions?.(tab),
                button(labels.separate(label), SquareArrowUpRightIcon, config.onSeparate(tab)),
                button(labels.close(label), Cancel01Icon, config.onClose(tab)),
              ),
            h.div
              .class("ui-pane-body")
              .attr("data-paper", config.paper?.(tab))
              .children(h.div.class("ui-pane-content").children(config.content(tab))),
          ),
      );
  };

  const dividerView = (divider: Divider, key: string) => {
    const axis = physicalAxis(group, divider.axis);
    const along = ({ x, y }: { readonly x: number; readonly y: number }) =>
      axis === "column" ? x : y;
    const active =
      resizing?.group === group.id &&
      resizing.divider.axis === divider.axis &&
      resizing.divider.column === divider.column &&
      resizing.divider.index === divider.index;
    const [first, second] = pairOf(sizes, divider);
    const a = Math.round(first);
    const b = Math.round(second);
    const smaller = Math.min(a, b);
    const shareAfter = (move: number) =>
      dividerShare(group, { group: group.id, divider, start: 0, initial: sizes }, move);
    const percent = (move: number) => String(Math.round(shareAfter(move) * 100));
    const measurement =
      smaller === minimum[axis] ? `${smaller} px · ${labels.minimum[axis]}` : `${a} px · ${b} px`;
    return h.div
      .key(key)
      .class("ui-split-divider")
      .attrs({
        role: "separator",
        tabindex: "0",
        "aria-valuenow": percent(0),
        "aria-valuemin": percent(-Infinity),
        "aria-valuemax": percent(Infinity),
        "aria-orientation": axis === "column" ? "vertical" : "horizontal",
        "aria-label": axis === "column" ? labels.resizeColumns : labels.resizePages,
        title: labels.resizeHint,
        "data-axis": axis,
        "data-active": flag(active),
      })
      .on(
        "pointerdown",
        (pointer) =>
          pointer.button === 0
            ? config.onPress({ group: group.id, divider, at: along(pointer) })
            : undefined,
        { capturePointer: true, preventDefault: true },
      )
      .on("pointermove", (pointer) => (active ? config.onMove(along(pointer)) : undefined))
      .on("pointerup", config.onRelease)
      .on("pointercancel", config.onRelease)
      .on(
        "keydown",
        ({ key, ctrl, alt, meta }) => {
          const move = ctrl || alt || meta ? undefined : keyMove(axis, key);
          return move === undefined
            ? undefined
            : config.onResize({ group: group.id, divider, share: shareAfter(move) });
        },
        { preventDefault: true },
      )
      .on("dblclick", config.onResize({ group: group.id, divider, share: 0.5 }))
      .children(active && h.span.class("ui-split-measure").children(measurement));
  };

  return (
    h.div
      .class("ui-split")
      // The outer gutter splitSizes counts on, set here so no stylesheet's reset can drop it.
      .style(split ? { padding: `${gutter}px` } : {})
      .attr("data-group", group.id)
      .attr("data-rows-first", flag(group.rowsFirst === true))
      .attr("data-projecting", flag(projecting))
      .children(
        group.columns.flatMap((column, c) => [
          c > 0 &&
            dividerView({ axis: "column", column: c - 1, index: c - 1 }, `columns-${column[0].id}`),
          h.div
            .key(column[0].id)
            .class("ui-split-column")
            .style({ flexGrow: String(sizes.columns[c] ?? 1) })
            .children(
              column.flatMap((tab, r) => [
                r > 0 && dividerView({ axis: "row", column: c, index: r - 1 }, `rows-${tab.id}`),
                paneView(tab, sizes.rows[c]?.[r] ?? 1),
              ]),
            ),
        ]),
        preview &&
          h.div
            .class("ui-drop-hint")
            .style(boxes?.get(preview.incoming.id) ?? {})
            .attr("data-side", preview.side)
            .children(
              h.span.class("ui-dock-diagram"),
              h.strong.children(labels.dock[preview.side](config.label(preview.incoming))),
              preview.side === "left" || preview.side === "right"
                ? labels.fullColumn
                : labels.inColumn,
            ),
        typeof plan === "string" && h.div.class("ui-drop-error").children(plan),
      )
  );
};
