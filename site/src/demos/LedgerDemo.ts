import { Ledger, sortRows } from "@jfalava/ui-effect-ui/ledger";
import { TonePill } from "@jfalava/ui-effect-ui/omnibar";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { packages, stackLabels } from "../packages.ts";
import type { Package } from "../packages.ts";

/** A Ledger of the packages: sortable by name or stack, and reordered by its handles. */

const Column = Schema.Literals(["name", "stack"]);
const Sort = Schema.NullOr(Schema.Struct({ column: Column, descending: Schema.Boolean }));

const LedgerMessage = UiSchema.TaggedEnum({
  ChangedSort: { sort: Sort },
  Reordered: { from: Schema.Int, to: Schema.Int },
});

const registryTones = { npm: "red", "crates.io": "orange", git: "plain" } as const;

export const LedgerDemo = Html.component({
  name: "LedgerDemo",
  props: Schema.Struct({}),
  model: Schema.Struct({ order: Schema.Array(Schema.String), sort: Sort }),
  message: LedgerMessage,
}).make({
  init: () => ({ order: packages.map((item) => item.name), sort: null }),
  update: {
    ChangedSort: ($, { sort }) => $.evolve({ sort }),
    Reordered: ($, { from, to }) => {
      const order = [...$.model.order];
      const [moved] = order.splice(from, 1);
      return moved === undefined ? $.model : $.evolve({ order: order.toSpliced(to, 0, moved) });
    },
  },
  view: (h, model) => {
    const rows = model.order.flatMap((name) => packages.filter((item) => item.name === name));
    return Ledger<Package, typeof LedgerMessage.Type, typeof Column.Type>(h, {
      label: "Packages",
      columns: [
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
      ],
      rows: sortRows(rows, model.sort, { name: (row) => row.name, stack: (row) => row.stack }),
      rowId: (row) => row.name,
      sort: model.sort,
      sortTo: { message: (sort) => LedgerMessage.ChangedSort({ sort }) },
      reorder: {
        onReorder: (from, to) => LedgerMessage.Reordered({ from, to }),
        labelOf: (row) => row.name,
      },
      className: "overflow-x-auto",
    });
  },
});
