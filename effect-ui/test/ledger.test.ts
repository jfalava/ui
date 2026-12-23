import { Effect, Schema } from "effect";
import type { Scope } from "effect";
import { UiSchema } from "effect/ui";
import { Html, HtmlServer } from "effect/ui/html";
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing";
import { SortableList, SortableListEvents } from "effect/ui/kit";
import { Locator } from "effect/ui/testing";
import { describe, expect, it } from "vitest";

import { Ledger, nextSort, sortRows } from "../src/ledger.ts";
import type { LedgerColumn, LedgerSort } from "../src/ledger.ts";

const run = (test: Effect.Effect<void, never, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(test));

describe("nextSort", () => {
  it("starts a new column in its first direction, flips it, then returns to the rows' order", () => {
    const first = nextSort(null, "name");
    expect(first).toEqual({ column: "name", descending: false });
    const second = nextSort(first, "name");
    expect(second).toEqual({ column: "name", descending: true });
    expect(nextSort(second, "name")).toBeNull();
  });

  it("starts a count descending, and a click on another column leaves the first", () => {
    const first = { isDescendingFirst: true };
    const count = nextSort({ column: "name", descending: true }, "count", first);
    expect(count).toEqual({ column: "count", descending: true });
    expect(nextSort(count, "count", first)).toEqual({ column: "count", descending: false });
    expect(nextSort({ column: "count", descending: false }, "count", first)).toBeNull();
  });

  it("returns a one-way column to the rows' order on its second click", () => {
    const oneWay = { isDescendingFirst: true, isOneWay: true };
    const count = nextSort(null, "count", oneWay);
    expect(count).toEqual({ column: "count", descending: true });
    expect(nextSort(count, "count", oneWay)).toBeNull();
  });
});

type File = { id: string; name: string; size: number | null };
const files: ReadonlyArray<File> = [
  { id: "a", name: "file10", size: 3 },
  { id: "b", name: "File2", size: null },
  { id: "c", name: "file1", size: 3 },
  { id: "d", name: "zeta", size: 1 },
];
const keys = { name: (file: File) => file.name, size: (file: File) => file.size };
const ids = (rows: ReadonlyArray<File>) => rows.map((file) => file.id).join("");

describe("sortRows", () => {
  it("compares text by locale with numbers in order, ignoring case", () => {
    expect(ids(sortRows(files, { column: "name", descending: false }, keys))).toBe("cbad");
    expect(ids(sortRows(files, { column: "name", descending: true }, keys))).toBe("dabc");
  });

  it("keeps ties in their own order and rows without a value last in both directions", () => {
    expect(ids(sortRows(files, { column: "size", descending: false }, keys))).toBe("dacb");
    // Descending flips the values, not the ties: a stays before c.
    expect(ids(sortRows(files, { column: "size", descending: true }, keys))).toBe("acdb");
  });

  it("leaves the rows alone without a sort or a key for its column", () => {
    expect(ids(sortRows(files, null, keys))).toBe("abcd");
    expect(
      ids(sortRows<File, "name" | "kind">(files, { column: "kind", descending: false }, keys)),
    ).toBe("abcd");
  });
});

type Id = "name" | "size";
const columns: ReadonlyArray<LedgerColumn<File, never, Id>> = [
  { id: "name", heading: "Name", cell: (file) => file.name, sortKey: "name", isRowHeader: true },
  {
    id: "size",
    heading: "Size",
    cell: (file) => String(file.size ?? "–"),
    sortKey: "size",
    isDescendingFirst: true,
    align: "end",
  },
];

describe("Ledger as links", () => {
  const Linked = Html.component({
    name: "Linked",
    model: Schema.Struct({}),
    message: UiSchema.TaggedEnum({}),
  }).make({
    init: () => ({}),
    update: {},
    view: (h) =>
      Ledger(h, {
        label: "Files",
        columns,
        rows: files,
        rowId: (file) => file.id,
        sort: { column: "size", descending: true },
        sortTo: {
          href: (sort) =>
            sort === null ? "/files" : `/files?sort=${sort.column}&desc=${sort.descending}`,
        },
      }),
  });

  it("marks the sorted column and links each heading to the sort its click asks for", async () => {
    const { html } = await Effect.runPromise(HtmlServer.renderToHtml(Linked, {}));
    expect(html).toMatch(/<th[^>]*aria-sort="descending"[^>]*>.*Size/su);
    expect(html).not.toMatch(/aria-sort="[^"]*"[^>]*>(?:(?!<\/th>).)*Name/su);
    // Size is descending, its first direction, so its next click goes ascending; Name starts.
    expect(html).toContain('href="/files?sort=size&amp;desc=false"');
    expect(html).toContain('href="/files?sort=name&amp;desc=false"');
    expect(html).toMatch(/<th[^>]*scope="row"[^>]*>file10/u);
  });
});

// Three, so a move from one end to the other differs from a swap.
const threeColumns: ReadonlyArray<LedgerColumn<File, never, Id>> = [
  ...columns,
  { id: "key", heading: "Key", cell: (file) => `#${file.id}` },
];

const Message = UiSchema.TaggedEnum({
  Sorted: {
    sort: Schema.NullOr(
      Schema.Struct({ column: Schema.Literals(["name", "size"]), descending: Schema.Boolean }),
    ),
  },
  Reordered: { from: Schema.Finite, to: Schema.Finite },
  ReorderedColumns: { from: Schema.Finite, to: Schema.Finite },
});

const Sorting = Html.component({
  name: "Sorting",
  model: Schema.Struct({
    sort: Schema.NullOr(
      Schema.Struct({ column: Schema.Literals(["name", "size"]), descending: Schema.Boolean }),
    ),
    order: Schema.Array(Schema.String),
    columns: Schema.Array(Schema.String),
  }),
  message: Message,
}).make({
  init: () => ({
    sort: null,
    order: files.map((file) => file.id),
    columns: threeColumns.map((column) => column.id),
  }),
  update: {
    Sorted: ($, { sort }) => $.evolve({ sort }),
    Reordered: ($, { from, to }) => {
      const order = [...$.model.order];
      order.splice(to, 0, ...order.splice(from, 1));
      return $.evolve({ order });
    },
    ReorderedColumns: ($, { from, to }) => {
      const next = [...$.model.columns];
      next.splice(to, 0, ...next.splice(from, 1));
      return $.evolve({ columns: next });
    },
  },
  view: (h, model) => {
    const rows = model.order.flatMap((id) => files.filter((file) => file.id === id));
    const sort: LedgerSort<Id> | null = model.sort;
    return Ledger(h, {
      label: "Files",
      columns: model.columns.flatMap((id) => threeColumns.filter((column) => column.id === id)),
      rows: sortRows(rows, sort, keys),
      rowId: (file) => file.id,
      sort,
      sortTo: { message: (next) => Message.Sorted({ sort: next }) },
      reorder: {
        onReorder: (from, to) => Message.Reordered({ from, to }),
        labelOf: (file) => file.name,
      },
      onReorderColumns: (from, to) => Message.ReorderedColumns({ from, to }),
    });
  },
});

describe("Ledger with Messages and handles", () => {
  const heading = (name: string) =>
    HtmlLocator.role("button", { name: new RegExp(`^${name}`, "u") });
  const handle = (name: string) => HtmlLocator.role("button", { name: `Reorder ${name}` });
  const firstRowHeader = Locator.make("the first row's header", (root) =>
    Locator.all(root, HtmlLocator.role("rowheader")).slice(0, 1),
  );

  it("sorts on a heading's click, and switches the handles off until the sort is cleared", () =>
    run(
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(Sorting, {});
        expect(() =>
          s
            .expect(handle("zeta"))
            .toBeDisabled(false)
            .click(heading("Size"))
            .expect(firstRowHeader)
            .toHaveText("file10")
            .expect(handle("zeta"))
            .toBeDisabled()
            .click(heading("Size"))
            .expect(firstRowHeader)
            .toHaveText("zeta")
            .click(heading("Size"))
            // Back in the rows' own order, so they can be dragged again.
            .expect(firstRowHeader)
            .toHaveText("file10")
            .expect(handle("zeta"))
            .toBeDisabled(false),
        ).not.toThrow();
      }),
    ));

  it("applies a drop the handles report, with the rows' own order", () =>
    run(
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(Sorting, {});
        expect(() =>
          s
            .childEmit(SortableList, "Files rows", SortableListEvents.Reordered({ from: 3, to: 0 }))
            .expect(firstRowHeader)
            .toHaveText("zeta"),
        ).not.toThrow();
      }),
    ));

  it("moves a column with its cells, whatever the sort", () =>
    run(
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(Sorting, {});
        const nth = (role: "columnheader" | "cell", index: number) =>
          Locator.make(`${role} ${index}`, (root) =>
            Locator.all(root, HtmlLocator.role(role)).slice(index, index + 1),
          );
        const move = SortableListEvents.Reordered({ from: 2, to: 0 });
        expect(() =>
          s
            .click(heading("Size"))
            .childEmit(SortableList, "Files columns", move)
            // After the row handles' own column: Key, Name, Size.
            .expect(nth("columnheader", 1))
            .toHaveText(/^Key/u)
            .expect(nth("columnheader", 2))
            .toHaveText(/^Name/u)
            .expect(nth("cell", 1))
            .toHaveText("#a"),
        ).not.toThrow();
      }),
    ));
});

describe("Ledgers side by side", () => {
  const Pair = Html.component({
    name: "Pair",
    model: Schema.Struct({}),
    message: Message,
  }).make({
    init: () => ({}),
    update: {
      Sorted: ($) => $.model,
      Reordered: ($) => $.model,
      ReorderedColumns: ($) => $.model,
    },
    view: (h) =>
      h.div.children(
        ...["Drafts", "Published"].map((label) =>
          Ledger(h, {
            label,
            columns,
            rows: files,
            rowId: (file) => file.id,
            reorder: {
              onReorder: (from, to) => Message.Reordered({ from, to }),
              labelOf: (file) => file.name,
            },
          }),
        ),
      ),
  });

  it("draws two tables with row handles in one view", async () => {
    const { html } = await Effect.runPromise(HtmlServer.renderToHtml(Pair, {}));
    expect(html).toContain('aria-label="Drafts"');
    expect(html).toContain('aria-label="Published"');
  });
});

describe("Ledger with pinned columns", () => {
  const PinnedMessage = UiSchema.TaggedEnum({
    Moved: { from: Schema.Finite, to: Schema.Finite },
  });
  const ids = ["first", "a", "b", "c", "last"];
  const Pinned = Html.component({
    name: "Pinned",
    model: Schema.Struct({ move: Schema.String }),
    message: PinnedMessage,
  }).make({
    init: () => ({ move: "" }),
    update: { Moved: ($, { from, to }) => $.evolve({ move: `${from} to ${to}` }) },
    view: (h, model) =>
      h.div.children(
        h.p.attr("role", "note").children(model.move),
        Ledger(h, {
          label: "Files",
          columns: ids.map((id) => ({
            id,
            heading: id,
            cell: (file: File) => file.name,
            isPinned: id === "first" || id === "last",
          })),
          rows: files,
          rowId: (file) => file.id,
          onReorderColumns: (from, to) => PinnedMessage.Moved({ from, to }),
        }),
      ),
  });

  it("gives handles only to the columns that move, and reports their place among all", () =>
    run(
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(Pinned, {});
        const handles = Locator.make("the handles' names", (root) =>
          Locator.all(root, HtmlLocator.role("button", { name: /^Reorder the/u })),
        );
        expect(() =>
          s
            .expect(handles)
            .toHaveCount(3)
            // a to the end of the three that move, which is before the last column.
            .childEmit(
              SortableList,
              "Files columns",
              SortableListEvents.Reordered({ from: 0, to: 2 }),
            )
            .expect(HtmlLocator.role("note"))
            .toHaveText("1 to 3"),
        ).not.toThrow();
      }),
    ));
});
