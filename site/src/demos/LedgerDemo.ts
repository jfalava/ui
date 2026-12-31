import { Ledger, sortRows } from "@jfalava/ui-effect-ui/ledger";
import type { LedgerColumn } from "@jfalava/ui-effect-ui/ledger";
import { TonePill } from "@jfalava/ui-effect-ui/omnibar";
import { Schema } from "effect";
import { Mount, UiSchema } from "effect/ui";
import { Html, HtmlMount } from "effect/ui/html";

import { packages, stackLabels } from "../packages.ts";
import type { Package } from "../packages.ts";

/** A Ledger of the packages: sortable by name or stack, with rows and columns that move. */

const Column = Schema.Literals(["name", "stack"]);
const Sort = Schema.NullOr(Schema.Struct({ column: Column, descending: Schema.Boolean }));

const LedgerMessage = UiSchema.TaggedEnum({
  Resized: { width: Schema.Finite },
  ChangedSort: { sort: Sort },
  Reordered: { from: Schema.Int, to: Schema.Int },
  ReorderedColumns: { from: Schema.Int, to: Schema.Int },
});

const registryPill = (h: Html.H<typeof LedgerMessage.Type>, { registry }: Package) =>
  TonePill(h, { text: registry, tone: registry === "npm" ? "red" : "plain" });

const columns = (
  h: Html.H<typeof LedgerMessage.Type>,
  foldRegistry: boolean,
): ReadonlyArray<LedgerColumn<Package, typeof LedgerMessage.Type, typeof Column.Type>> => [
  {
    id: "name",
    heading: "Package",
    cell: (row) => {
      const start = row.name.indexOf("/") + 1;
      return h.span
        .class("font-mono text-[0.8125rem]")
        .children(
          start > 0 &&
            h.span.class("font-normal text-muted-foreground").children(row.name.slice(0, start)),
          h.span.class("inline-block @max-[26rem]:block").children(row.name.slice(start)),
        );
    },
    sortKey: "name",
    isRowHeader: true,
  },
  {
    id: "summary",
    heading: "Description",
    cell: (row) => h.span.class("text-muted-foreground").children(row.summary),
  },
  {
    id: "stack",
    heading: "Stack",
    cell: (row) =>
      foldRegistry
        ? h.div
            .class("flex flex-col items-start gap-0.5")
            .children(stackLabels[row.stack], registryPill(h, row))
        : stackLabels[row.stack],
    sortKey: "stack",
  },
  {
    id: "registry",
    heading: "Registry",
    cell: (row) => registryPill(h, row),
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
    width: Schema.Finite,
    order: Schema.Array(Schema.String),
    columns: Schema.Array(Schema.String),
    sort: Sort,
  }),
  message: LedgerMessage,
}).make({
  init: () => ({
    width: 0,
    order: packages.map((item) => item.name),
    columns: ["name", "summary", "stack", "registry"],
    sort: null,
  }),
  update: {
    Resized: ($, { width }) => $.evolve({ width }),
    ChangedSort: ($, { sort }) => $.evolve({ sort }),
    Reordered: ($, { from, to }) => $.evolve({ order: moved($.model.order, from, to) }),
    ReorderedColumns: ($, { from, to }) => $.evolve({ columns: moved($.model.columns, from, to) }),
  },
  view: (h, model) => {
    const rows = model.order.flatMap((name) => packages.filter((item) => item.name === name));
    // A CSS-hidden column would still be a keyboard drop target. Give Ledger only the
    // visible columns, then translate its drop positions back to the full order.
    const foldRegistry = model.width < 340;
    const all = columns(h, foldRegistry);
    const ordered = model.columns.flatMap((id) => all.filter((column) => column.id === id));
    const visible = ordered.filter(
      ({ id }) => (model.width >= 560 || id !== "summary") && (!foldRegistry || id !== "registry"),
    );
    const indexOf = (at: number) => ordered.findIndex((column) => column.id === visible[at]?.id);
    const table = Ledger<Package, typeof LedgerMessage.Type, typeof Column.Type>(h, {
      label: "Packages",
      columns: visible,
      rows: sortRows(rows, model.sort, { name: (row) => row.name, stack: (row) => row.stack }),
      rowId: (row) => row.name,
      sort: model.sort,
      sortTo: { message: (sort) => LedgerMessage.ChangedSort({ sort }) },
      reorder: {
        onReorder: (from, to) => LedgerMessage.Reordered({ from, to }),
        labelOf: (row) => row.name,
      },
      onReorderColumns: (from, to) =>
        LedgerMessage.ReorderedColumns({ from: indexOf(from), to: indexOf(to) }),
    });
    return h.div
      .class("@container")
      .onMount(HtmlMount.Size().pipe(Mount.map(({ width }) => LedgerMessage.Resized({ width }))))
      .children(table);
  },
});
