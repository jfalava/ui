import { Ledger, sortRows } from "@jfalava/ui-effect-ui/ledger";
import type { LedgerColumn } from "@jfalava/ui-effect-ui/ledger";
import { TonePill } from "@jfalava/ui-effect-ui/omnibar";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { packages, stackLabels } from "../packages.ts";
import type { Package } from "../packages.ts";

/** A Ledger of the packages: sortable by name or stack, with rows and columns that move. */

const Column = Schema.Literals(["name", "stack"]);
const Sort = Schema.NullOr(Schema.Struct({ column: Column, descending: Schema.Boolean }));

const LedgerMessage = UiSchema.TaggedEnum({
  ChangedSort: { sort: Sort },
  Reordered: { from: Schema.Int, to: Schema.Int },
  ReorderedColumns: { from: Schema.Int, to: Schema.Int },
});

const registryTones = { npm: "red", "crates.io": "orange", git: "plain" } as const;

const columns = (
  h: Html.H<typeof LedgerMessage.Type>,
): ReadonlyArray<LedgerColumn<Package, typeof LedgerMessage.Type, typeof Column.Type>> => [
  {
    id: "name",
    heading: "Package",
    cell: (row) => h.span.class("font-mono").children(row.name),
    sortKey: "name",
    isRowHeader: true,
  },
  {
    id: "summary",
    heading: "What it is",
    cell: (row) => row.summary,
    className: "max-sm:hidden",
  },
  {
    id: "stack",
    heading: "Stack",
    cell: (row) => stackLabels[row.stack],
    sortKey: "stack",
  },
  {
    id: "registry",
    heading: "Registry",
    cell: (row) => TonePill(h, { text: row.registry, tone: registryTones[row.registry] }),
    align: "end",
  },
];

/** The list with one entry moved, as the Ledger reports a drop. */
const moved = (list: ReadonlyArray<string>, from: number, to: number) => {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
};

export const LedgerDemo = Html.component({
  name: "LedgerDemo",
  props: Schema.Struct({}),
  model: Schema.Struct({
    order: Schema.Array(Schema.String),
    columns: Schema.Array(Schema.String),
    sort: Sort,
  }),
  message: LedgerMessage,
}).make({
  init: () => ({
    order: packages.map((item) => item.name),
    columns: ["name", "summary", "stack", "registry"],
    sort: null,
  }),
  update: {
    ChangedSort: ($, { sort }) => $.evolve({ sort }),
    Reordered: ($, { from, to }) => $.evolve({ order: moved($.model.order, from, to) }),
    ReorderedColumns: ($, { from, to }) => $.evolve({ columns: moved($.model.columns, from, to) }),
  },
  view: (h, model) => {
    const rows = model.order.flatMap((name) => packages.filter((item) => item.name === name));
    return Ledger<Package, typeof LedgerMessage.Type, typeof Column.Type>(h, {
      label: "Packages",
      columns: model.columns.flatMap((id) => columns(h).filter((column) => column.id === id)),
      rows: sortRows(rows, model.sort, { name: (row) => row.name, stack: (row) => row.stack }),
      rowId: (row) => row.name,
      sort: model.sort,
      sortTo: { message: (sort) => LedgerMessage.ChangedSort({ sort }) },
      reorder: {
        onReorder: (from, to) => LedgerMessage.Reordered({ from, to }),
        labelOf: (row) => row.name,
      },
      onReorderColumns: (from, to) => LedgerMessage.ReorderedColumns({ from, to }),
      className: "overflow-x-auto",
    });
  },
});
