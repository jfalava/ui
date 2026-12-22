import { Effect, Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html, HtmlServer } from "effect/ui/html";
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing";
import { expect, it } from "vitest";

import {
  dividerShare,
  dropAt,
  fitsSplit,
  paneBoxes,
  SplitPanes,
  splitSizes,
} from "../src/split-panes.ts";

const a = { id: "a", title: "Uno" };
const b = { id: "b", title: "Dos" };
const group = { id: "g", focus: a.id, columns: [[a], [b]] } as const;
const space = { width: 826, height: 625 };
const divider = { axis: "column", column: 0, index: 0 } as const;

it("pins small panes, but keeps an oversized restored split visible", () => {
  const weighted = { ...group, sizes: { columns: [1, 9], rows: [[1], [1]] } };
  expect(splitSizes(weighted, space).columns).toEqual([320, 480]);
  expect(fitsSplit(group, { ...space, width: 666 })).toBe(true);
  const narrow = { ...space, width: 626 };
  expect(fitsSplit(group, narrow)).toBe(false);
  expect(splitSizes(weighted, narrow).columns).toEqual([300, 300]);
});

it("transposes the projected frames and the divider minimum together", () => {
  const rows = { ...group, rowsFirst: true };
  const resizing = { group: group.id, divider, start: 308, initial: splitSizes(rows, space) };
  expect(paneBoxes(rows, space).get(b.id)).toEqual({
    left: "8px",
    top: "316px",
    width: "808px",
    height: "300px",
  });
  expect(dividerShare(rows, resizing, 338)).toBe(0.55);
  expect(dividerShare(rows, resizing, 0)).toBe(0.4);
  expect(dividerShare(rows, resizing, 625)).toBe(0.6);
});

it("spans the outer edge but splits the target farther inside", () => {
  expect(dropAt(200, 48, 400, 300)).toEqual({ side: "top", span: true });
  expect(dropAt(200, 49, 400, 300)).toEqual({ side: "top", span: false });
});

const Message = UiSchema.TaggedEnum({ Report: { text: Schema.String } });
const report = (text: string) => Message.Report({ text });
const noop = () => report("");
const Page = Html.component({
  name: "Page",
  props: Schema.Struct({ rowsFirst: Schema.Boolean }),
  model: Schema.String,
  message: Message,
}).make({
  init: () => "",
  update: { Report: (_, { text }) => text },
  view: (h, model) =>
    h.div.children(
      SplitPanes(h, {
        group: { ...group, rowsFirst: h.props.rowsFirst },
        space,
        resizing: { group: group.id, divider, start: 0, initial: splitSizes(group, space) },
        projecting: true,
        preview: { group, incoming: b, side: "right" },
        label: (tab) => tab.title,
        content: (tab) => h.p.children(tab.id),
        labels: {
          resizeColumns: "Columnas",
          resizePages: "Filas",
          resizeHint: "Ajustar",
          minimum: { column: "Ancho", row: "Alto" },
          dock: {
            left: String,
            right: (label) => `Derecha: ${label}`,
            top: String,
            bottom: String,
          },
          fullColumn: "Columna",
          inColumn: "Fila",
          dragPage: String,
          separate: String,
          close: (label) => `Cerrar ${label}`,
        },
        tabType: "application/x-tab",
        externalTypes: ["text/plain"],
        onDrop: ({ target, side, span }, data) =>
          report(`${data["text/plain"]} ${target} ${side} ${span}`),
        onClose: (tab) => report(`closed ${tab.id}`),
        onFocus: noop,
        onDragStart: noop,
        onDragEnd: noop(),
        onHover: noop,
        onLeave: noop,
        onSeparate: noop,
        onPress: noop,
        onMove: noop,
        onRelease: noop(),
        onResize: ({ share }) => report(`share ${share}`),
      }),
      h.p.attr("role", "status").children(model),
    ),
});

it("renders the controlled preview and the active pair's measurements", async () => {
  const { html } = await Effect.runPromise(HtmlServer.renderToHtml(Page, { rowsFirst: false }));
  expect(html).toContain("Derecha: Dos");
  expect(html).toContain('class="ui-drop-hint"');
  expect(html).toContain("400 px · 400 px");
  expect(html).toContain('aria-label="Columnas"');
});

it("passes external drag data and handle actions back to the owner", () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const scene = yield* HtmlScene.make(Page, { rowsFirst: false });
        expect(() =>
          scene
            .drop(HtmlLocator.role("region", { name: "Uno" }), {
              data: { "text/plain": "new" },
              x: 5,
              y: 100,
              width: 400,
              height: 200,
            })
            .expect(HtmlLocator.role("status"))
            .toHaveText("new a left true")
            .click(HtmlLocator.role("button", { name: "Cerrar Dos" }))
            .expect(HtmlLocator.role("status"))
            .toHaveText("closed b"),
        ).not.toThrow();
      }),
    ),
  ));

it("moves a focused divider along its own axis, from one minimum to the other", () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const status = HtmlLocator.role("status");
        const columns = HtmlLocator.role("separator", { name: "Columnas" });
        const wide = yield* HtmlScene.make(Page, { rowsFirst: false });
        // Two panes of 400 px, neither under 320 px.
        expect(() =>
          wide
            .expect(columns)
            .toHaveAttribute("tabindex", "0")
            .expect(columns)
            .toHaveAttribute("aria-valuenow", "50")
            .expect(columns)
            .toHaveAttribute("aria-valuemin", "40")
            .expect(columns)
            .toHaveAttribute("aria-valuemax", "60")
            .keydown(columns, "ArrowRight")
            .expect(status)
            .toHaveText("share 0.525")
            .keydown(columns, "ArrowLeft")
            .expect(status)
            .toHaveText("share 0.475")
            .keydown(columns, "Home")
            .expect(status)
            .toHaveText("share 0.4")
            .keydown(columns, "End")
            .expect(status)
            .toHaveText("share 0.6")
            // The other axis' arrows, and the browser's Back, are not the divider's.
            .keydown(columns, "ArrowDown")
            .expectIgnored()
            .keydown(columns, "ArrowLeft", { alt: true })
            .expectIgnored(),
        ).not.toThrow();

        const rows = HtmlLocator.role("separator", { name: "Filas" });
        const tall = yield* HtmlScene.make(Page, { rowsFirst: true });
        // Two panes of 300 px, so 20 px is a fifteenth of a pane.
        expect(() =>
          tall
            .keydown(rows, "ArrowDown")
            .expect(status)
            .toHaveText(`share ${320 / 600}`)
            .keydown(rows, "ArrowRight")
            .expectIgnored(),
        ).not.toThrow();
      }),
    ),
  ));
