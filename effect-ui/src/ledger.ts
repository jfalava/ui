import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import ArrowUp01Icon from "@hugeicons/core-free-icons/ArrowUp01Icon";
import ArrowUpDownIcon from "@hugeicons/core-free-icons/ArrowUpDownIcon";
import DragDropVerticalIcon from "@hugeicons/core-free-icons/DragDropVerticalIcon";
import { Predicate } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";
import { SortableList } from "effect/ui/kit";
import type { SortableListAnnouncement } from "effect/ui/kit";

import { Icon, visuallyHidden } from "./parts.ts";

/**
 * Ledger: a table of records. A sortable column's heading sorts by it, as a link when the sort
 * lives in the address or as a Message when it lives in the page's Model. Rows can also be
 * reordered by a handle, by pointer or keyboard through the kit's `SortableList`, while no
 * column sort hides their own order. Columns can be reordered the same way, by dragging a heading
 * or by its handle, whatever the sort.
 *
 * Every view is a plain function of what the page passes in: the page owns the rows, the sort
 * and both orders, sorts on the server or with `sortRows`, and applies what a drop reports.
 *
 * Parts: `.ui-ledger` (the box around the table, with `className`), `table.ui-ledger-table`,
 * `th.ui-ledger-heading` (`aria-sort` on the sorted column) with `a` or `button.ui-ledger-sort`
 * and its `.ui-ledger-sort-icon`, `tr.ui-ledger-row` (with `rowClass`; while reordering, the
 * kit's `data-moving` and `data-drop-position` of `before` or `after`), `.ui-ledger-cell` (a `td`,
 * or a `th` for `isRowHeader`), `td.ui-ledger-empty`, and for reordering
 * `th.ui-ledger-handle-heading`, `td.ui-ledger-handle-cell` and `button.ui-ledger-handle` (the
 * kit's `data-moving` and `data-disabled`), and for reordering columns
 * `button.ui-ledger-column-handle` in each heading, with the kit's `data-moving` and
 * `data-drop-position` on the heading itself. Headings and cells carry `data-align` (`start` or
 * `end`) and the column's `className`.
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
  /** Keys the column's cells, and is its item when columns are reordered. */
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
  /** `end` for numbers, so the app's CSS can line their digits up; `data-align` carries it. */
  align?: "start" | "end";
  /** The cell names its row for screen readers (`<th scope="row">`), usually the first column. */
  isRowHeader?: boolean;
  /**
   * Keeps the column in its place while `onReorderColumns` lets the others move: it has no handle,
   * and no other column can be dropped past it. For the first columns, the last ones, or both.
   */
  isPinned?: boolean;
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
  /**
   * The table's accessible name. It also keys the lists behind `reorder` and `onReorderColumns`, so
   * give each such table in a view its own, and one that stays the same.
   */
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
  /**
   * Lets the columns be reordered, and says what a move sends: indexes into `columns` as passed.
   * The page keeps the order and passes `columns` in it.
   */
  onReorderColumns?: (from: number, to: number) => M;
  /** What the table says with no rows, `labels.empty` unless set; the headings stay. */
  empty?: View.Input<M>;
  /** The table's words; any left out are `ledgerLabels`' English. */
  labels?: Partial<LedgerLabels>;
  /** Classes for one row, such as a dimmed one that is hidden from the public. */
  rowClass?: (row: Row) => string | undefined;
  /** Classes for the box the table sits in, such as one that scrolls it sideways. */
  className?: string;
}>;

// VIEW

const sortIcons = {
  ascending: ArrowUp01Icon,
  descending: ArrowDown01Icon,
  none: ArrowUpDownIcon,
} as const;

/** The column's place in `data-align`, `end` for numbers so their digits line up. */
const alignOf = (align: "start" | "end" | undefined) => align ?? "start";

/** A column's `<th>`, without what is in it. */
const headingCell = <Row, M, Id extends string>(
  h: Html.H<M>,
  column: LedgerColumn<Row, M, Id>,
  config: LedgerConfig<Row, M, Id>,
) =>
  h.th.class("ui-ledger-heading", column.className).attrs({
    scope: "col",
    "aria-sort": sortState(column, config.sort ?? null),
    "data-align": alignOf(column.align),
  });

/** The direction the rows are sorted in by this column, as `aria-sort` says it. */
const sortState = <Row, M, Id extends string>(
  column: LedgerColumn<Row, M, Id>,
  sort: LedgerSort<Id> | null,
) =>
  sort !== null && column.sortKey !== undefined && sort.column === column.sortKey
    ? sort.descending
      ? ("descending" as const)
      : ("ascending" as const)
    : undefined;

/** What a heading says: its text, as a control when the column sorts. */
const headingText = <Row, M, Id extends string>(
  h: Html.H<M>,
  column: LedgerColumn<Row, M, Id>,
  config: LedgerConfig<Row, M, Id>,
): View.Input<M> => {
  if (column.isHeadingHidden === true) {
    return h.span.attr("style", visuallyHidden).children(column.heading);
  }
  const to = config.sortTo;
  if (column.sortKey === undefined || to === undefined) {
    return column.heading;
  }
  const sort = config.sort ?? null;
  const next = nextSort(sort, column.sortKey, column);
  // The arrow shows the direction the column is sorted, or both while it is not.
  const content = [
    column.heading,
    Icon(h, sortIcons[sortState(column, sort) ?? "none"], "ui-ledger-sort-icon"),
  ] as const;
  // The kit starts no drag from a button or a link unless it is marked as a handle. A press that
  // does not move is still a click, so the title sorts and drags its column.
  const drags = config.onReorderColumns !== undefined && column.isPinned !== true;
  const mark = { "data-sortable-handle": drags ? "" : undefined };
  return "href" in to
    ? h.a
        .class("ui-ledger-sort")
        .attrs({ ...mark, href: to.href(next) })
        .children(...content)
    : h.button
        .class("ui-ledger-sort")
        .attrs({ ...mark, type: "button" })
        .on("click", to.message(next))
        .children(...content);
};

const cells = <Row, M, Id extends string>(
  h: Html.H<M>,
  row: Row,
  columns: ReadonlyArray<LedgerColumn<Row, M, Id>>,
) =>
  columns.map((column) =>
    (column.isRowHeader === true ? h.th.attr("scope", "row") : h.td)
      .key(column.id)
      .class("ui-ledger-cell", column.className)
      .attr("data-align", alignOf(column.align))
      .children(column.cell(row)),
  );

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
  /** A column handle's name, for screen readers. */
  reorderColumn: (label: string) => `Reorder the ${label} column`,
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
      .class("ui-ledger-empty")
      .attr("colspan", String(span))
      .children(config.empty ?? labels.empty),
  );

/** The table: headings that sort, the rows, and handles for the rows and columns that move. */
export const Ledger = <Row, M, Id extends string>(
  h: Html.H<M>,
  config: LedgerConfig<Row, M, Id>,
) => {
  const labels = { ...ledgerLabels, ...config.labels };
  const { columns, onReorderColumns, reorder } = config;
  const movable = columns.filter((column) => column.isPinned !== true);
  const rowHandles = reorder !== undefined && handleHeading(h, reorder, labels);
  const still = (column: LedgerColumn<Row, M, Id>) =>
    headingCell(h, column, config)
      .key(column.id)
      .children(headingText(h, column, config));
  if (onReorderColumns === undefined) {
    return ledgerBox(h, config, labels, h.tr.children(rowHandles, ...columns.map(still)));
  }
  // The list counts only the columns that move, and the page all of them.
  const indexOf = (at: number) => columns.findIndex((column) => column.id === movable[at]?.id);
  return SortableList(h, {
    // A view can have several tables, and two lists in one view need keys of their own.
    key: `${config.label} columns`,
    props: { items: movable.map((column) => column.id), orientation: "horizontal" },
    onEmit: ({ from, to }) => onReorderColumns(indexOf(from), indexOf(to)),
    view: (sortable) => {
      const { announcement } = sortable;
      const headings = columns.map((column) => {
        if (column.isPinned === true) {
          return still(column);
        }
        const { id } = column;
        const handle = sortable
          .handle({ element: h.button, id })
          .attr("aria-label", labels.reorderColumn(column.heading))
          .class("ui-ledger-column-handle")
          .children(Icon(h, DragDropVerticalIcon));
        return sortable
          .item({ element: headingCell(h, column, config), id })
          .children(headingText(h, column, config), handle);
      });
      const moved = columns.find((column) => column.id === announcement?.id);
      return ledgerBox(
        h,
        config,
        labels,
        sortable.list(h.tr).children(rowHandles, ...headings),
        sortable
          .status(h.div.attr("style", visuallyHidden))
          .children(
            announcement === undefined || moved === undefined
              ? ""
              : labels.announce(announcement, moved.heading),
          ),
      );
    },
  });
};

/** The box, with the table under its row of headings and what the columns' moves announce. */
const ledgerBox = <Row, M, Id extends string>(
  h: Html.H<M>,
  config: LedgerConfig<Row, M, Id>,
  labels: LedgerLabels,
  headings: View.Input<M>,
  columnStatus?: View.Input<M>,
) => {
  const table = (body: View.Input<M>) =>
    h.table
      .class("ui-ledger-table")
      .attr("aria-label", config.label)
      .children(h.thead.children(headings), body);
  const box = h.div.class("ui-ledger", config.className);
  const reorder = config.reorder;

  if (reorder === undefined || config.rows.length === 0) {
    const span = config.columns.length + (reorder === undefined ? 0 : 1);
    return box.children(
      table(
        h.tbody.children(
          ...(config.rows.length === 0
            ? [emptyRow(h, config, labels, span)]
            : config.rows.map((row) =>
                h.tr
                  .key(config.rowId(row))
                  .class("ui-ledger-row", config.rowClass?.(row))
                  .children(...cells(h, row, config.columns)),
              )),
        ),
      ),
      columnStatus,
    );
  }

  const isSorted = (config.sort ?? null) !== null;
  const labelOf = (id: string) => {
    const row = config.rows.find((entry) => config.rowId(entry) === id);
    return row === undefined ? id : reorder.labelOf(row);
  };
  return SortableList(h, {
    key: `${config.label} rows`,
    props: { items: config.rows.map(config.rowId), disabled: isSorted },
    onEmit: ({ from, to }) => reorder.onReorder(from, to),
    view: (sortable) => {
      const { announcement } = sortable;
      return box.children(
        table(
          sortable.list(h.tbody).children(
            config.rows.map((row) => {
              const id = config.rowId(row);
              return sortable
                .item({ element: h.tr, id })
                .class("ui-ledger-row", config.rowClass?.(row))
                .children(
                  h.td
                    .key("handle")
                    .class("ui-ledger-handle-cell")
                    .children(
                      sortable
                        .handle({ element: h.button, id })
                        .attrs({
                          "aria-label": labels.reorder(reorder.labelOf(row)),
                          title: isSorted ? labels.clearSortToReorder : undefined,
                        })
                        .class("ui-ledger-handle")
                        .children(Icon(h, DragDropVerticalIcon)),
                    ),
                  ...cells(h, row, config.columns),
                );
            }),
          ),
        ),
        sortable
          .status(h.div.attr("style", visuallyHidden))
          .children(
            announcement === undefined
              ? ""
              : (reorder.announce ?? labels.announce)(announcement, labelOf(announcement.id)),
          ),
        columnStatus,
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
    .class("ui-ledger-handle-heading")
    .attr("scope", "col")
    .children(h.span.attr("style", visuallyHidden).children(reorder.heading ?? labels.order));
