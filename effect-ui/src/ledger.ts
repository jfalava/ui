import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import ArrowUp01Icon from "@hugeicons/core-free-icons/ArrowUp01Icon";
import ArrowUpDownIcon from "@hugeicons/core-free-icons/ArrowUpDownIcon";
import { Predicate } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";
import { SortableList } from "effect/ui/kit";
import type { SortableListAnnouncement } from "effect/ui/kit";

import { Icon } from "./parts.ts";

/**
 * Ledger: a table of records. A sortable column's heading sorts by it, as a link when the sort
 * lives in the address or as a Message when it lives in the page's Model. Rows can also be
 * reordered by a handle, by pointer or keyboard through the kit's `SortableList`, while no
 * column sort hides their own order.
 *
 * Every view is a plain function of what the page passes in: the page owns the rows, the sort
 * and the order, sorts on the server or with `sortRows`, and applies what a drop reports.
 */

// SORTING

/** The column the rows are sorted by and its direction; `null` is the rows' own order. */
export type LedgerSort<Id extends string = string> = Readonly<{ column: Id; descending: boolean }>;

/** How a column sorts: which direction comes first, and whether it has only that one. */
export type SortDirections = Readonly<{ isDescendingFirst?: boolean; isOneWay?: boolean }>;

/**
 * The sort a heading's click asks for: a new column starts in its first direction, the same
 * column flips to the other, and a third click returns the rows to their own order. A one-way
 * column, such as a server order with one direction, goes straight back on the second click.
 */
export const nextSort = <Id extends string>(
  sort: LedgerSort<Id> | null,
  column: Id,
  directions: SortDirections = {},
): LedgerSort<Id> | null => {
  const first = directions.isDescendingFirst ?? false;
  if (sort === null || sort.column !== column) {
    return { column, descending: first };
  }
  return sort.descending === first && directions.isOneWay !== true
    ? { column, descending: !first }
    : null;
};

/** What a sortable column sorts by: text compares by locale and numbers, numbers by value. */
export type SortKey<Row> = (row: Row) => string | number | null;

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/**
 * The rows sorted by one column's key, for a page that sorts in the browser. Ties and rows
 * without a value keep their own order; rows without a value go last either way.
 */
export const sortRows = <Row, Id extends string>(
  rows: ReadonlyArray<Row>,
  sort: LedgerSort<Id> | null,
  keys: Readonly<Partial<Record<Id, SortKey<Row>>>>,
): ReadonlyArray<Row> => {
  const key = sort === null ? undefined : keys[sort.column];
  if (sort === null || key === undefined) {
    return rows;
  }
  const direction = sort.descending ? -1 : 1;
  return rows
    .map((row, index) => ({ row, index, value: key(row) }))
    .toSorted((a, b) => {
      if (a.value === null || b.value === null) {
        return a.value === b.value ? a.index - b.index : a.value === null ? 1 : -1;
      }
      const order =
        typeof a.value === "number" && typeof b.value === "number"
          ? a.value - b.value
          : collator.compare(String(a.value), String(b.value));
      return order === 0 ? a.index - b.index : order * direction;
    })
    .map(({ row }) => row);
};

// COLUMNS

export type LedgerColumn<Row, M, Id extends string = string> = Readonly<{
  /** Keys the column's cells. */
  id: string;
  /** The heading; with `isHeadingHidden`, only screen readers hear it, as for a column of buttons. */
  heading: string;
  isHeadingHidden?: boolean;
  cell: (row: Row) => View.Input<M>;
  /** What the heading's click sorts by, as `LedgerSort.column`; without one, the heading only names. */
  sortKey?: Id;
  /** The first click sorts this column descending, as for counts and dates. */
  isDescendingFirst?: boolean;
  /** The column sorts only in its first direction, as a server order with one direction does. */
  isOneWay?: boolean;
  /** `end` for numbers, so their digits line up. */
  align?: "start" | "end";
  /** The cell names its row for screen readers (`<th scope="row">`), usually the first column. */
  isRowHeader?: boolean;
  /** Classes for the column's heading and cells, such as a width or `max-sm:hidden`. */
  className?: string;
}>;

/** Where a heading's click goes: a link for a sort in the address, a Message for one in the Model. */
export type LedgerSortTo<M, Id extends string> =
  | Readonly<{ href: (sort: LedgerSort<Id> | null) => string }>
  | Readonly<{ message: (sort: LedgerSort<Id> | null) => M }>;

export type LedgerReorder<Row, M> = Readonly<{
  /** Indexes into the rows as passed, as `SortableList` reports them. */
  onReorder: (from: number, to: number) => M;
  /** What the handle and the announcements call a row. */
  labelOf: (row: Row) => string;
  /** The handles' column heading for screen readers, `labels.order` unless set. */
  heading?: string;
  /** What the live region says after a move, `labels.announce` unless set. */
  announce?: (announcement: SortableListAnnouncement, label: string) => string;
}>;

export type LedgerConfig<Row, M, Id extends string> = Readonly<{
  /** The table's accessible name. */
  label: string;
  columns: ReadonlyArray<LedgerColumn<Row, M, Id>>;
  rows: ReadonlyArray<Row>;
  /** A key for each row that its edits do not change. */
  rowId: (row: Row) => string;
  /** The current sort; leave it out for a table whose rows are only in their own order. */
  sort?: LedgerSort<Id> | null;
  /** Required for a column with a `sortKey` to draw its heading as a control. */
  sortTo?: LedgerSortTo<M, Id>;
  /** Handles that reorder the rows. They are switched off while a column sort is applied. */
  reorder?: LedgerReorder<Row, M>;
  /** What the table says with no rows, `labels.empty` unless set; the headings stay. */
  empty?: View.Input<M>;
  /** The table's words; any left out are `ledgerLabels`' English. */
  labels?: Partial<LedgerLabels>;
  /** Classes for one row, such as a dimmed one that is hidden from the public. */
  rowClass?: (row: Row) => string | undefined;
  /** Classes for the scrolling box the table sits in. */
  className?: string;
}>;

// VIEW

const cellBase = "px-3 py-2 align-middle first:pl-2 last:pr-2";
const alignOf = (align: "start" | "end" | undefined) =>
  align === "end" ? "text-right tabular-nums" : "text-left";

const sortIcons = {
  ascending: ArrowUp01Icon,
  descending: ArrowDown01Icon,
  none: ArrowUpDownIcon,
} as const;

/** The arrow beside a sortable heading: the direction it is sorted, or a faint hint on hover. */
const sortIcon = <M>(h: Html.H<M>, state: "ascending" | "descending" | undefined) =>
  Icon(h, sortIcons[state ?? "none"], {
    className: state === undefined ? "size-3.5 opacity-0 group-hover/sort:opacity-60" : "size-3.5",
    strokeWidth: 2,
  });

const sortControl =
  "group/sort -mx-1 inline-flex items-center align-middle gap-1 rounded-md border-0 bg-transparent px-1 py-0.5 [font:inherit] text-inherit no-underline outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60";

const heading = <Row, M, Id extends string>(
  h: Html.H<M>,
  column: LedgerColumn<Row, M, Id>,
  config: LedgerConfig<Row, M, Id>,
) => {
  const sort = config.sort ?? null;
  const state =
    sort !== null && column.sortKey !== undefined && sort.column === column.sortKey
      ? sort.descending
        ? ("descending" as const)
        : ("ascending" as const)
      : undefined;
  const cell = h.th
    .key(column.id)
    .attrs({ scope: "col", "aria-sort": state })
    .class(
      cellBase,
      alignOf(column.align),
      "border-b border-border text-[0.8125rem] font-medium whitespace-nowrap text-muted-foreground",
      column.className,
    );
  if (column.isHeadingHidden === true) {
    return cell.children(h.span.class("sr-only").children(column.heading));
  }
  const to = config.sortTo;
  if (column.sortKey === undefined || to === undefined) {
    return cell.children(column.heading);
  }
  const next = nextSort(sort, column.sortKey, column);
  const content = [column.heading, sortIcon(h, state)] as const;
  return cell.children(
    "href" in to
      ? h.a
          .attr("href", to.href(next))
          .class(sortControl, column.align === "end" && "flex-row-reverse")
          .children(...content)
      : h.button
          .attr("type", "button")
          .on("click", to.message(next))
          .class(sortControl, "cursor-pointer", column.align === "end" && "flex-row-reverse")
          .children(...content),
  );
};

const cells = <Row, M, Id extends string>(
  h: Html.H<M>,
  row: Row,
  columns: ReadonlyArray<LedgerColumn<Row, M, Id>>,
) =>
  columns.map((column) =>
    (column.isRowHeader === true ? h.th.attr("scope", "row") : h.td)
      .key(column.id)
      .class(cellBase, alignOf(column.align), "font-normal", column.className)
      .children(column.cell(row)),
  );

const rowLine = "border-b border-border last:border-b-0";

/** Where a moved row would land: a line along the top or the foot of the row it lands by. */
const dropLine =
  "data-[drop-position=before]:*:shadow-[inset_0_2px_0_var(--color-ring)] data-[drop-position=after]:*:shadow-[inset_0_-2px_0_var(--color-ring)] data-moving:opacity-60";

const handleClass =
  "flex size-8 cursor-grab touch-none items-center justify-center rounded-md border-0 bg-transparent text-base text-muted-foreground hover:bg-raised focus-visible:ring-2 focus-visible:ring-ring/60 active:cursor-grabbing data-disabled:cursor-default data-disabled:opacity-30 data-moving:bg-nested data-moving:ring-2 data-moving:ring-ring";

const englishVerbs = {
  PickedUp: "picked up",
  Moved: "moved",
  Dropped: "dropped",
  Cancelled: "move cancelled",
} as const satisfies Readonly<Record<SortableListAnnouncement["_tag"], string>>;

/**
 * The table's words, in English unless the app passes others. Those that take a row's label are
 * whole sentences, so a language puts the label where it goes.
 */
export const ledgerLabels = {
  /** What the table says with no rows. */
  empty: "Nothing here.",
  /** The handles' column heading, for screen readers. */
  order: "Order",
  /** A handle's name, for screen readers. */
  reorder: (label: string) => `Reorder ${label}`,
  /** A handle's tooltip while a column sort switches it off. */
  clearSortToReorder: "Clear the sort to reorder",
  /** What the live region says after a move. */
  announce: (announcement: SortableListAnnouncement, label: string) =>
    `${label}: ${englishVerbs[announcement._tag]}, position ${announcement.position} of ${announcement.count}.${Predicate.isTagged(announcement, "PickedUp") ? " Use the arrow keys to move it, and press the handle again to drop it." : ""}`,
};
export type LedgerLabels = typeof ledgerLabels;

const emptyRow = <Row, M, Id extends string>(
  h: Html.H<M>,
  config: LedgerConfig<Row, M, Id>,
  labels: LedgerLabels,
  span: number,
) =>
  h.tr.key("empty").children(
    h.td
      .attr("colspan", String(span))
      .class("px-3 py-6 text-sm text-muted-foreground")
      .children(config.empty ?? labels.empty),
  );

/** The table: headings that sort, the rows, and handles when the rows can be reordered. */
export const Ledger = <Row, M, Id extends string>(
  h: Html.H<M>,
  config: LedgerConfig<Row, M, Id>,
) => {
  const headings = config.columns.map((column) => heading(h, column, config));
  const table = (head: ReadonlyArray<View.Input<M>>, body: View.Input<M>) =>
    h.table
      .attr("aria-label", config.label)
      .class("w-full border-collapse text-sm")
      .children(h.thead.children(h.tr.children(...head)), body);
  const box = h.div.class("overflow-x-auto", config.className);
  const reorder = config.reorder;
  const labels = { ...ledgerLabels, ...config.labels };

  if (reorder === undefined || config.rows.length === 0) {
    const span = config.columns.length + (reorder === undefined ? 0 : 1);
    const head =
      reorder === undefined ? headings : [handleHeading(h, reorder, labels), ...headings];
    return box.children(
      table(
        head,
        h.tbody.children(
          ...(config.rows.length === 0
            ? [emptyRow(h, config, labels, span)]
            : config.rows.map((row) =>
                h.tr
                  .key(config.rowId(row))
                  .class(rowLine, config.rowClass?.(row))
                  .children(...cells(h, row, config.columns)),
              )),
        ),
      ),
    );
  }

  const isSorted = (config.sort ?? null) !== null;
  const labelOf = (id: string) => {
    const row = config.rows.find((entry) => config.rowId(entry) === id);
    return row === undefined ? id : reorder.labelOf(row);
  };
  return SortableList(h, {
    props: { items: config.rows.map(config.rowId), disabled: isSorted },
    onEmit: ({ from, to }) => reorder.onReorder(from, to),
    view: (sortable) => {
      const { announcement } = sortable;
      return box.children(
        table(
          [handleHeading(h, reorder, labels), ...headings],
          sortable.list(h.tbody).children(
            config.rows.map((row) => {
              const id = config.rowId(row);
              return sortable
                .item({ element: h.tr, id })
                .class(rowLine, dropLine, config.rowClass?.(row))
                .children(
                  h.td
                    .key("handle")
                    .class("w-0 py-1 pr-0 pl-1 align-middle")
                    .children(
                      sortable
                        .handle({ element: h.button, id })
                        .attrs({
                          "aria-label": labels.reorder(reorder.labelOf(row)),
                          title: isSorted ? labels.clearSortToReorder : undefined,
                        })
                        .class(handleClass)
                        .children("⋮⋮"),
                    ),
                  ...cells(h, row, config.columns),
                );
            }),
          ),
        ),
        sortable
          .status(h.div.class("sr-only"))
          .children(
            announcement === undefined
              ? ""
              : (reorder.announce ?? labels.announce)(announcement, labelOf(announcement.id)),
          ),
      );
    },
  });
};

const handleHeading = <Row, M>(
  h: Html.H<M>,
  reorder: LedgerReorder<Row, M>,
  labels: LedgerLabels,
) =>
  h.th
    .key("handle")
    .attr("scope", "col")
    .class("w-0 border-b border-border p-0")
    .children(h.span.class("sr-only").children(reorder.heading ?? labels.order));
