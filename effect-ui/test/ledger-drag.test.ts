// @vitest-environment jsdom
// The kit follows the pointer on the page itself, so the table is mounted in a document.
import { Effect, Schema } from "effect";
import { UiSchema } from "effect/ui";
import { BrowserHost, Html } from "effect/ui/html";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { Ledger } from "../src/ledger.ts";

const Message = UiSchema.TaggedEnum({
  Sorted: {},
  ReorderedColumns: { from: Schema.Finite, to: Schema.Finite },
});

const Table = Html.component({
  name: "Table",
  props: Schema.Struct({ isLinked: Schema.Boolean }),
  model: Schema.Struct({ columns: Schema.Array(Schema.String), sorts: Schema.Finite }),
  message: Message,
}).make({
  init: () => ({ columns: ["a", "b", "c"], sorts: 0 }),
  update: {
    Sorted: ($) => $.evolve({ sorts: $.model.sorts + 1 }),
    ReorderedColumns: ($, { from, to }) => {
      const columns = [...$.model.columns];
      columns.splice(to, 0, ...columns.splice(from, 1));
      return $.evolve({ columns });
    },
  },
  view: (h, model) =>
    h.div.children(
      h.output.children(String(model.sorts)),
      Ledger(h, {
        label: "Files",
        columns: model.columns.map((id) => ({
          id,
          heading: id,
          cell: (row: string) => row,
          sortKey: id,
        })),
        rows: ["row"],
        rowId: (row) => row,
        sort: null,
        sortTo: h.props.isLinked ? { href: () => "#sorted" } : { message: () => Message.Sorted() },
        onReorderColumns: (from, to) => Message.ReorderedColumns({ from, to }),
      }),
    ),
});

const headings = () => Array.from(document.querySelectorAll("th"));
/** How often the button sorted, and where the link went. */
const sorted = () => `${document.querySelector("output")?.textContent}${location.hash}`;
const order = () => headings().map((heading) => heading.textContent);

// jsdom has no layout: each heading is 100px wide, in its order on the page.
beforeEach(() => {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const at = Array.from<Element>(headings()).indexOf(this);
    return new DOMRect(Math.max(at, 0) * 100, 0, 100, 40);
  });
  document.elementsFromPoint = (x) =>
    headings().slice(Math.floor(x / 100), Math.floor(x / 100) + 1);
});

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

const pointer = (target: EventTarget, type: string, clientX: number, buttons: number) =>
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 1,
      pointerType: "mouse",
      isPrimary: true,
      clientX,
      clientY: 20,
      buttons,
    }),
  );

it.each([
  { isLinked: false, afterClick: "1" },
  { isLinked: true, afterClick: "0#sorted" },
])(
  "moves a column dragged by the title that sorts it, and a press alone still sorts: $isLinked",
  ({ isLinked, afterClick }) =>
    Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          yield* BrowserHost.mountEffect(Table, { isLinked }, document.body);
          yield* Effect.promise(async () => {
            const title = await vi.waitFor(() => {
              const found = document.querySelector<HTMLElement>(".ui-ledger-sort");
              expect(found).not.toBeNull();
              return found!;
            });
            pointer(title, "pointerdown", 20, 1);
            pointer(document, "pointermove", 120, 1);
            pointer(document, "pointermove", 280, 1);
            pointer(document, "pointerup", 280, 0);
            title.click();
            await vi.waitFor(() => expect(order()).toEqual(["b", "c", "a"]));
            expect(sorted()).toBe("0");

            await new Promise((resolve) => {
              setTimeout(resolve, 10);
            });
            title.click();
            await vi.waitFor(() => expect(sorted()).toBe(afterClick));
          });
        }),
      ),
    ),
);
