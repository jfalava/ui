import Add01Icon from "@hugeicons/core-free-icons/Add01Icon";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import ArrowUp01Icon from "@hugeicons/core-free-icons/ArrowUp01Icon";
import Delete02Icon from "@hugeicons/core-free-icons/Delete02Icon";
import DragDropVerticalIcon from "@hugeicons/core-free-icons/DragDropVerticalIcon";
import HeadingIcon from "@hugeicons/core-free-icons/HeadingIcon";
import Image01Icon from "@hugeicons/core-free-icons/Image01Icon";
import LeftToRightListBulletIcon from "@hugeicons/core-free-icons/LeftToRightListBulletIcon";
import Link01Icon from "@hugeicons/core-free-icons/Link01Icon";
import MoreVerticalIcon from "@hugeicons/core-free-icons/MoreVerticalIcon";
import QuoteDownIcon from "@hugeicons/core-free-icons/QuoteDownIcon";
import SourceCodeIcon from "@hugeicons/core-free-icons/SourceCodeIcon";
import TextBoldIcon from "@hugeicons/core-free-icons/TextBoldIcon";
import TextIcon from "@hugeicons/core-free-icons/TextIcon";
import TextItalicIcon from "@hugeicons/core-free-icons/TextItalicIcon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import { Predicate, Schema } from "effect";
import { Component, UiSchema } from "effect/ui";
import { Html, HtmlCommand, Markdown, MarkdownParser } from "effect/ui/html";
import { Menu, SortableList, Toolbar } from "effect/ui/kit";

import * as Blocks from "./blocks.ts";
import * as History from "./history.ts";
import { Icon, visuallyHidden } from "./parts.ts";
import type { IconData } from "./parts.ts";

export { BlockKind, kindLabels } from "./blocks.ts";

/**
 * Vellum: a Markdown body edited one block at a time. Every block is rendered until it is
 * clicked, then its Markdown is edited in place, with its controls on top of it: to move it, add a
 * block beside it, turn it (or only the lines selected in it) into another kind, or remove it. A
 * row at the end adds a block of each kind. The Markdown toggle swaps in one textarea for the
 * whole body, for pasting or bulk edits.
 *
 * `controls` picks how they look. `floating`, the default, is a bar of icons over the open block,
 * with bold, italic and link. `labelled` is a bar of icons with words in the open block, and Move
 * and Add on a closed block under the pointer.
 *
 * The page owns the Markdown: it comes in as `markdown` and every edit goes out as `Changed`, with
 * `typing` when it was typed, for the page's `History.record`; any other edit is an undo step of
 * its own.
 * Vellum owns only which block is open. A `markdown` that no longer matches the open block, such
 * as an undo in the page, closes it.
 *
 * Parts: `.ui-vellum` (`data-controls`, and `data-source` while it shows the whole body's
 * textarea, `textarea.ui-vellum-source`, with the toggle in `.ui-vellum-source-actions`),
 * `ul.ui-vellum-blocks` of `li.ui-vellum-item` (the kit's `data-moving` and `data-drop-position`
 * while one moves). A closed block is `.ui-vellum-block` around `.ui-vellum-rendered`'s Markdown;
 * the open one, `li[data-open]`, is `.ui-vellum-editor` around `textarea.ui-vellum-input`.
 *
 * Floating: `.ui-vellum-float` before the editor, around `.ui-vellum-toolbar` of
 * `.ui-vellum-tools` groups of `button.ui-vellum-tool` (`data-disabled`, `data-popup-open`; the
 * drag handle is also `.ui-vellum-handle`), and `.ui-vellum-menu` beside `.ui-menu-popup`.
 *
 * Labelled: `.ui-vellum-toolbar` in the editor, with `.ui-vellum-actions` (`.ui-vellum-handle`,
 * `.ui-vellum-toolbar-spacer`, `.ui-vellum-remove`, `.ui-vellum-done`) and `.ui-vellum-kinds`
 * (`aria-pressed`), each of `button.ui-segment`, then `p.ui-vellum-hint`. A closed block has
 * `.ui-vellum-edge` with the handle and `.ui-vellum-insert`.
 *
 * Under them: `p.ui-vellum-error`, and `.ui-vellum-add` with `button.ui-vellum-toggle`
 * (`aria-pressed`). An empty body has `.ui-vellum-add-label` and a `button.ui-vellum-add-kind` per
 * kind there; any other has one `button.ui-vellum-add-kind` (`data-popup-open`), whose
 * `.ui-vellum-menu` lists the kinds.
 */

/** Every block kind, for `kinds`. */
export const allKinds: ReadonlyArray<Blocks.BlockKind> = Blocks.BlockKind.literals;

export const VellumProps = Schema.Struct({
  /** Prefix for the element ids; give each Vellum on a page its own. */
  id: Schema.String,
  /** Names the body for assistive tech. */
  label: Schema.String,
  markdown: Schema.String,
  /** The kinds a block can be, such as `allKinds`; a page that renders less offers less. */
  kinds: Schema.Array(Blocks.BlockKind),
  /** A validation message for the body, or null. */
  error: Schema.NullOr(Schema.String),
  /** Icons floating over the open block, the default, or icons with words in it. */
  controls: Schema.optional(Schema.Literals(["floating", "labelled"])),
});
export type VellumProps = typeof VellumProps.Type;

export const VellumEvents = UiSchema.TaggedEnum({
  Changed: { markdown: Schema.String, typing: Schema.optional(History.Typing) },
});
export type VellumEvents = typeof VellumEvents.Type;

const MenuName = Schema.Literals(["kind", "add", "more", "append"]);
type MenuName = typeof MenuName.Type;

const Selection = Schema.Struct({ start: Schema.Int, end: Schema.Int });

export const VellumModel = Schema.Struct({
  /** The block being written, if any. */
  open: Schema.NullOr(Blocks.OpenBlock),
  /** The last selection in the open block, which a kind applies to. */
  selection: Selection,
  /** The open menu, if any: one of the floating bar's, or `append` under the blocks. */
  menu: Schema.NullOr(MenuName),
  /** Whether the open block was last moved with Up or Down, which its place is read out after. */
  isMoved: Schema.Boolean,
  /** The whole body as one Markdown textarea. */
  source: Schema.Boolean,
});
export type VellumModel = typeof VellumModel.Type;

export const VellumMessage = UiSchema.TaggedEnum({
  RequestedOpenBlock: { start: Schema.Int, end: Schema.Int },
  UpdatedBlock: { text: Schema.String, start: Schema.Int, end: Schema.Int },
  UpdatedSelection: { start: Schema.Int, end: Schema.Int },
  ClickedKind: { kind: Blocks.BlockKind },
  RequestedCloseBlock: {},
  ClickedRemove: {},
  ClickedAdd: { kind: Blocks.BlockKind },
  ClickedInsert: { offset: Schema.Int, kind: Blocks.BlockKind },
  ClickedMark: { mark: Blocks.Mark },
  ClickedMove: { by: Schema.Literals([-1, 1]) },
  RequestedMenu: { menu: Schema.NullOr(MenuName) },
  Reordered: { from: Schema.Int, to: Schema.Int },
  UpdatedSource: { markdown: Schema.String, start: Schema.Int },
  ClickedSource: {},
});
export type VellumMessage = typeof VellumMessage.Type;

const BlockInput = Html.ref("VellumBlock", "textarea");
const focusBlock = HtmlCommand.focus(BlockInput, () => Component.noop);
const MoveButton = Html.ref("VellumMove", "button");
/** A closed block, by its index. */
const ClosedBlock = Html.ref("VellumClosedBlock", "div");

/** The open block, unless the page's Markdown has moved on without it. */
const openIn = (model: VellumModel, markdown: string) =>
  model.open !== null && Blocks.joined(model.open) === markdown ? model.open : null;

/** The Markdown with the open block closed: an emptied block goes away. */
const closedMarkdown = (open: Blocks.OpenBlock | null, markdown: string) =>
  open === null ? markdown : open.text.trim() ? Blocks.joined(open) : Blocks.withoutBlock(open);

/** `Changed` when `next` differs from what the page has. */
const changes = (props: VellumProps, next: string, typing?: History.Typing) =>
  next === props.markdown
    ? []
    : [VellumEvents.Changed({ markdown: next, ...(typing !== undefined && { typing }) })];

const noSelection = { start: 0, end: 0 };

const VellumDef = Html.component({
  name: "Vellum",
  props: VellumProps,
  model: VellumModel,
  message: VellumMessage,
  events: VellumEvents,
});

type Rendered = Readonly<{ id: string; source: string; start: number; end: number }>;

/** The open block's id in the list, which no closed block's can be: it holds while it is typed in. */
const openId = "open";

/**
 * The blocks of one stretch of the body, with offsets into the whole body. A block's id is its
 * text (and which repeat of that text it is), so it follows the block when the order changes.
 * `seen` counts the repeats across stretches.
 */
const blocksOf = (
  text: string,
  offset: number,
  seen: Map<string, number>,
): ReadonlyArray<Rendered> =>
  Blocks.blockRanges(text).map((range) => {
    const source = text.slice(range.start, range.end);
    const repeat = seen.get(source) ?? 0;
    seen.set(source, repeat + 1);
    return {
      id: `${repeat}:${source}`,
      source,
      start: offset + range.start,
      end: offset + range.end,
    };
  });

/** Every block in order, the open one with them. */
const rowsOf = (markdown: string, open: Blocks.OpenBlock | null): ReadonlyArray<Rendered> => {
  const seen = new Map<string, number>();
  if (open === null) {
    return blocksOf(markdown, 0, seen);
  }
  const start = open.before.length;
  const end = start + open.text.length;
  return [
    ...blocksOf(open.before, 0, seen),
    { id: openId, source: open.text, start, end },
    ...blocksOf(open.after, end, seen),
  ];
};

/**
 * One block's Markdown, rendered. Declared outside the view and given only the block's text, so
 * `h.lazy` parses a block again only when that text changes, not on every keystroke in another
 * block: parsing is one synchronous step, which holds up the page for as long as it runs.
 */
const rendered = <M>(h: Html.H<M>, source: string) =>
  h.div.class("ui-vellum-rendered").children(
    Markdown.viewBlocks(h, MarkdownParser.parseMarkdownLenient(source, { islands: {} }).document, {
      views: {
        // A click anywhere on a block opens it, so its links must not also leave the page.
        // An anchor without `href` is plain text to the browser and to assistive tech.
        Link: (inline, { url }, content) => inline.a.attr("title", url).children(content),
      },
    }),
  );

/** A closed block, rendered as Markdown; a click, Enter or Space opens it. */
const blockView = VellumDef.fragment((h, block: Rendered, index: number) =>
  h.div
    .ref(ClosedBlock.at(`${index}`))
    .attrs({ role: "button", tabindex: "0", "aria-label": "Edit this block" })
    .on("click", VellumMessage.RequestedOpenBlock({ start: block.start, end: block.end }))
    .on(
      "keydown",
      ({ key }) =>
        key === "Enter" || key === " "
          ? VellumMessage.RequestedOpenBlock({ start: block.start, end: block.end })
          : undefined,
      { preventDefault: true },
    )
    .class("ui-vellum-block")
    .children(h.lazy(rendered, block.source)),
);

const kindIcons: Record<Blocks.BlockKind, IconData> = {
  text: TextIcon,
  heading: HeadingIcon,
  list: LeftToRightListBulletIcon,
  quote: QuoteDownIcon,
  code: SourceCodeIcon,
  image: Image01Icon,
};

const markTools = [
  { mark: "bold", label: "Bold", icon: TextBoldIcon },
  { mark: "italic", label: "Italic", icon: TextItalicIcon },
  { mark: "link", label: "Link", icon: Link01Icon },
] as const;

const moveTools = [
  { value: "up", by: -1, label: "Up", icon: ArrowUp01Icon },
  { value: "down", by: 1, label: "Down", icon: ArrowDown01Icon },
] as const;

/** Whether the open block, at `index` of `count`, has nowhere to go `by` one place. */
const isAtEnd = ({ index, count }: { index: number; count: number }, by: -1 | 1) =>
  by === -1 ? index === 0 : index === count - 1;

/** A button other parts have already added to, such as the list's handle or a menu's trigger. */
type ButtonElement = ReturnType<Html.H<VellumMessage>["button"]["attr"]>;

/** What the open block's controls need: the block, its handle in the list, and the open menu. */
type Tools = Readonly<{
  open: Blocks.OpenBlock;
  handle: ButtonElement;
  menu: MenuName | null;
}>;

type MenuEntry = Readonly<{
  value: string;
  label: string;
  icon: IconData;
  /** Set on the entries of a choice, where one is the current one. */
  checked?: boolean;
  message: VellumMessage;
}>;

/** One of Vellum's menus; `trigger` draws its button, such as in the floating bar's toolbar. */
const menuView = VellumDef.fragment(
  (
    h,
    config: Readonly<{
      name: MenuName;
      title: string;
      isOpen: boolean;
      entries: ReadonlyArray<MenuEntry>;
      trigger: (element: ButtonElement) => ButtonElement;
    }>,
  ) =>
    Menu(h, {
      key: config.name,
      props: {
        open: config.isOpen,
        items: config.entries.map(({ value, label, checked }) => ({ value, label, checked })),
        align: "start",
        sideOffset: 6,
        // The page scrolls behind it, as behind the bar.
        modal: false,
      },
      onEmit: {
        RequestedOpen: () => VellumMessage.RequestedMenu({ menu: config.name }),
        RequestedClose: () => VellumMessage.RequestedMenu({ menu: null }),
        Picked: ({ value }) => config.entries.find((entry) => entry.value === value)?.message,
        Highlighted: () => undefined,
        RequestedQuery: () => undefined,
        Settled: () => undefined,
      },
      view: (menu) =>
        h.div.class("ui-contents").children(
          config.trigger(menu.trigger({ element: h.button })),
          menu
            .positioner(h.div)
            .class("ui-menu-positioner")
            .children(
              menu
                .popup(h.div)
                .class("ui-menu-popup ui-vellum-menu")
                .attr("aria-label", config.title)
                .children(
                  h.p.class("ui-menu-label").attr("aria-hidden", "true").children(config.title),
                  config.entries.map(({ value, label, icon, checked }) => {
                    const element = h.div.class("ui-menu-option");
                    return (
                      checked === undefined
                        ? menu.item({ element, value })
                        : menu.radioItem({ element, value, closeOnClick: true })
                    ).children(Icon(h, icon), h.span.class("ui-menu-option-label").children(label));
                  }),
                ),
            ),
        ),
    }),
);

/** The open block's controls as icons, over it. */
const floatingView = VellumDef.fragment((h, { open, handle, menu }: Tools) => {
  const kind = Blocks.kindOf(open.text);
  const place = Blocks.placeOf(open);
  const start = open.before.length;
  const end = start + open.text.length;
  // Neither a fence nor an image's text renders bold, italic or a link.
  const hasMarks = kind !== "code" && kind !== "image";
  return h.div.class("ui-vellum-float").children(
    Toolbar(h, {
      props: {
        items: [
          { value: "add" },
          { value: "kind" },
          { value: "drag" },
          ...moveTools.map(({ value, by }) => ({ value, disabled: isAtEnd(place, by) })),
          ...markTools.map(({ mark }) => ({ value: mark, disabled: !hasMarks })),
          { value: "more" },
          { value: "done" },
        ],
      },
      view: (toolbar) => {
        const tool = (
          value: string,
          label: string,
          icon: IconData,
          element: ButtonElement = h.button,
        ) =>
          toolbar
            .button({ element, value })
            .class("ui-vellum-tool")
            .attrs({ type: "button", "aria-label": label, title: label })
            .children(Icon(h, icon));
        return toolbar
          .root(h.div)
          .class("ui-vellum-toolbar")
          .attr("aria-label", "Block")
          .children(
            h.div.class("ui-vellum-tools").children(
              menuView(h, {
                name: "add",
                title: "Add below",
                isOpen: menu === "add",
                entries: h.props.kinds.map((each) => ({
                  value: each,
                  label: Blocks.kindLabels[each],
                  icon: kindIcons[each],
                  message: VellumMessage.ClickedInsert({ offset: end, kind: each }),
                })),
                trigger: (element) => tool("add", "Add a block below", Add01Icon, element),
              }),
            ),
            h.div.class("ui-vellum-tools").children(
              menuView(h, {
                name: "kind",
                title: "Turn into",
                isOpen: menu === "kind",
                entries: h.props.kinds.map((each) => ({
                  value: each,
                  label: Blocks.kindLabels[each],
                  icon: kindIcons[each],
                  checked: each === kind,
                  message: VellumMessage.ClickedKind({ kind: each }),
                })),
                trigger: (element) =>
                  tool(
                    "kind",
                    `Block kind: ${Blocks.kindLabels[kind]}`,
                    kindIcons[kind],
                    element,
                  ).children(Icon(h, ArrowDown01Icon, "ui-vellum-caret")),
              }),
              tool("drag", "Move block", DragDropVerticalIcon, handle.class("ui-vellum-handle")),
              moveTools.map(({ value, by, label, icon }) =>
                tool(value, `Move ${label.toLowerCase()}`, icon)
                  .ref(MoveButton.at(value))
                  .on("click", VellumMessage.ClickedMove({ by })),
              ),
            ),
            h.div.class("ui-vellum-tools").children(
              markTools.map(({ mark, label, icon }) =>
                tool(mark, label, icon)
                  // Focus stays in the text, so a phone's keyboard does not close and open again.
                  .on("mousedown", () => undefined, { preventDefault: "always" })
                  .on("click", VellumMessage.ClickedMark({ mark })),
              ),
            ),
            h.div.class("ui-vellum-tools").children(
              menuView(h, {
                name: "more",
                title: "More",
                isOpen: menu === "more",
                entries: [
                  {
                    value: "above",
                    label: "Add above",
                    icon: Add01Icon,
                    message: VellumMessage.ClickedInsert({ offset: start, kind: "text" }),
                  },
                  {
                    value: "remove",
                    label: "Remove",
                    icon: Delete02Icon,
                    message: VellumMessage.ClickedRemove(),
                  },
                ],
                trigger: (element) => tool("more", "More", MoreVerticalIcon, element),
              }),
              tool("done", "Done", Tick02Icon).on("click", VellumMessage.RequestedCloseBlock()),
            ),
          );
      },
    }),
  );
});

/** The open block's controls as icons with words, in two rows on top of its text. */
const labelledView = VellumDef.fragment((h, { open, handle }: Tools) => {
  const kind = Blocks.kindOf(open.text);
  const place = Blocks.placeOf(open);
  return Toolbar(h, {
    props: {
      items: [
        { value: "drag" },
        ...moveTools.map(({ value, by }) => ({ value, disabled: isAtEnd(place, by) })),
        { value: "add" },
        { value: "remove" },
        { value: "done" },
        ...h.props.kinds.map((value) => ({ value })),
      ],
    },
    view: (toolbar) => {
      const tool = (
        value: string,
        label: string,
        icon: IconData,
        element: ButtonElement = h.button,
      ) =>
        toolbar
          .button({ element, value })
          .class("ui-segment")
          .attr("type", "button")
          .children(Icon(h, icon), label);
      return toolbar
        .root(h.div)
        .class("ui-vellum-toolbar")
        .attr("aria-label", "Block")
        .children(
          h.div.class("ui-vellum-actions").children(
            tool("drag", "Move", DragDropVerticalIcon, handle.class("ui-vellum-handle")),
            moveTools.map(({ value, by, label, icon }) =>
              tool(value, label, icon)
                .ref(MoveButton.at(value))
                .on("click", VellumMessage.ClickedMove({ by })),
            ),
            tool("add", "Add", Add01Icon)
              .attr("title", "Add a block below")
              .on(
                "click",
                VellumMessage.ClickedInsert({
                  offset: open.before.length + open.text.length,
                  kind: "text",
                }),
              ),
            h.span.class("ui-vellum-toolbar-spacer"),
            tool("remove", "Remove", Delete02Icon, h.button.class("ui-vellum-remove")).on(
              "click",
              VellumMessage.ClickedRemove(),
            ),
            tool("done", "Done", Tick02Icon, h.button.class("ui-vellum-done")).on(
              "click",
              VellumMessage.RequestedCloseBlock(),
            ),
          ),
          h.div
            .class("ui-vellum-kinds")
            .attrs({ role: "group", "aria-label": "Block kind" })
            .children(
              h.props.kinds.map((each) =>
                tool(each, Blocks.kindLabels[each], kindIcons[each])
                  .attrs({
                    title: `Make the selected lines, or the whole block, ${Blocks.kindLabels[each].toLowerCase()}`,
                    "aria-pressed": each === kind ? "true" : "false",
                  })
                  .on("click", VellumMessage.ClickedKind({ kind: each })),
              ),
            ),
        );
    },
  });
});

/** The open block's Markdown, with the labelled controls on top of it. */
const editorView = VellumDef.fragment((h, tools: Tools) => {
  const inputId = `${h.props.id}-block`;
  const isLabelled = h.props.controls === "labelled";
  return h.div.class("ui-vellum-editor").children(
    isLabelled && labelledView(h, tools),
    h.label.attrs({ for: inputId, style: visuallyHidden }).children("Block Markdown"),
    h.textarea
      .ref(BlockInput)
      .class("ui-vellum-input")
      // One row, for the CSS to grow with the text.
      .attrs({ id: inputId, rows: "1" })
      .value(tools.open.text)
      .on("input", ({ value, selectionStart, selectionEnd }) =>
        VellumMessage.UpdatedBlock({
          text: value,
          start: selectionStart ?? 0,
          end: selectionEnd ?? 0,
        }),
      )
      .on("selectionchange", ({ selectionStart, selectionEnd }) =>
        VellumMessage.UpdatedSelection({ start: selectionStart ?? 0, end: selectionEnd ?? 0 }),
      )
      // Escape that cancels an input method's composition only cancels that.
      .on(
        "keydown",
        ({ key, composing }) =>
          key === "Escape" && !composing ? VellumMessage.RequestedCloseBlock() : undefined,
        { preventDefault: true },
      ),
    isLabelled &&
      h.p
        .class("ui-vellum-hint")
        .children("Markdown. Select lines first to change only those. Esc to finish."),
  );
});

/** Every block, the open one with its controls, each a place another can be dropped at. */
const blocksView = VellumDef.fragment(
  (h, model: VellumModel, open: Blocks.OpenBlock | null, rows: ReadonlyArray<Rendered>) =>
    SortableList(h, {
      props: { items: rows.map((block) => block.id) },
      onEmit: ({ from, to }) => VellumMessage.Reordered({ from, to }),
      view: (sortable) => {
        const { announcement } = sortable;
        const place = open === null ? null : Blocks.placeOf(open);
        const handleOf = (id: string) =>
          sortable
            .handle({ element: h.button, id })
            .attrs({ type: "button", title: "Drag to move" });
        return h.div.children(
          sortable
            .list(h.ul)
            .class("ui-vellum-blocks")
            .attr("aria-label", "Blocks")
            .children(
              rows.map((block, index) => {
                const item = sortable.item({ element: h.li, id: block.id }).class("ui-vellum-item");
                if (open !== null && block.id === openId) {
                  // Only its handle drags it: dragging in its text selects the text.
                  const handle = handleOf(openId).attr("draggable", "true");
                  const tools = { open, handle, menu: model.menu };
                  return item
                    .attrs({ draggable: "false", "data-open": "" })
                    .children(
                      h.props.controls !== "labelled" && floatingView(h, tools),
                      editorView(h, tools),
                    );
                }
                return item.children(
                  h.props.controls === "labelled" &&
                    h.div.class("ui-vellum-edge").children(
                      handleOf(block.id)
                        .class("ui-segment ui-vellum-handle")
                        .children(Icon(h, DragDropVerticalIcon), "Move"),
                      h.button
                        .class("ui-segment ui-vellum-insert")
                        .attrs({ type: "button", title: "Add a block below" })
                        .on(
                          "click",
                          VellumMessage.ClickedInsert({ offset: block.end, kind: "text" }),
                        )
                        .children(Icon(h, Add01Icon), "Add"),
                    ),
                  blockView(h, block, index),
                );
              }),
            ),
          sortable
            .status(h.p.attr("style", visuallyHidden))
            .children(
              model.isMoved && place !== null
                ? `Block ${place.index + 1} of ${place.count}: moved.`
                : announcement === undefined
                  ? ""
                  : `Block ${announcement.position} of ${announcement.count}: ${
                      Predicate.isTagged(announcement, "PickedUp")
                        ? "picked up. Move it with the arrow keys and press its handle again to drop it, or Escape to cancel."
                        : announcement._tag.toLowerCase()
                    }.`,
            ),
        );
      },
    }),
);

/** What every change of the open block starts from: no selection, menu or announcement. */
const settled = { selection: noSelection, menu: null, isMoved: false };

export const Vellum = VellumDef.make({
  init: () => ({ open: null, ...settled, source: false }),
  update: {
    // Offsets are into the whole body with the open block in place, which is the page's
    // Markdown; so the clicked block opens before the last one closes, and an emptied last
    // block stays as blank lines until the next edit around it.
    RequestedOpenBlock: ($, { start, end }) =>
      $.evolve({ open: Blocks.open($.props.markdown, { start, end }), ...settled }).run(focusBlock),
    UpdatedBlock: ($, { text, start, end }) => {
      const open = openIn($.model, $.props.markdown);
      if (open === null) {
        return $.model;
      }
      const next = { ...open, text };
      return $.evolve({ open: next, selection: { start, end } }).emit(
        // Where the block starts names it: that holds while it is typed in. The text up to the
        // caret ends in a space when a word does, wherever in the body the block is.
        ...changes($.props, Blocks.joined(next), {
          key: `block:${open.before.length}`,
          value: text.slice(0, start),
        }),
      );
    },
    UpdatedSelection: ($, { start, end }) => $.evolve({ selection: { start, end } }),
    ClickedKind: ($, { kind }) => {
      const open = openIn($.model, $.props.markdown);
      if (open === null) {
        return $.model;
      }
      const next = Blocks.withKindAt(open, $.model.selection, kind);
      return $.evolve({ open: next, ...settled })
        .emit(...changes($.props, Blocks.joined(next)))
        .run(focusBlock);
    },
    ClickedMark: ($, { mark }) => {
      const open = openIn($.model, $.props.markdown);
      if (open === null) {
        return $.model;
      }
      const { text, selection } = Blocks.withMark(open.text, $.model.selection, mark);
      const next = { ...open, text };
      return $.evolve({ open: next, ...settled, selection })
        .emit(...changes($.props, Blocks.joined(next)))
        .run(focusBlock)
        .run(HtmlCommand.select(BlockInput, () => Component.noop, selection));
    },
    RequestedCloseBlock: ($) => {
      const open = openIn($.model, $.props.markdown);
      const next = $.evolve({ open: null, ...settled });
      return open === null
        ? next
        : next
            .emit(...changes($.props, closedMarkdown(open, $.props.markdown)))
            .run(
              HtmlCommand.focus(
                ClosedBlock.at(`${Blocks.placeOf(open).index}`),
                () => Component.noop,
              ),
            );
    },
    ClickedRemove: ($) => {
      const open = openIn($.model, $.props.markdown);
      return $.evolve({ open: null, ...settled }).emit(
        ...(open === null ? [] : changes($.props, Blocks.withoutBlock(open))),
      );
    },
    ClickedAdd: ($, { kind }) => {
      const markdown = closedMarkdown(openIn($.model, $.props.markdown), $.props.markdown);
      const next = Blocks.appended(markdown, Blocks.templates[kind]);
      return $.evolve({ open: next, ...settled, source: false })
        .emit(...changes($.props, Blocks.joined(next)))
        .run(focusBlock);
    },
    ClickedInsert: ($, { offset, kind }) => {
      const next = {
        ...Blocks.insertedAt($.props.markdown, offset),
        text: Blocks.templates[kind],
      };
      return $.evolve({ open: next, ...settled })
        .emit(...changes($.props, Blocks.joined(next)))
        .run(focusBlock);
    },
    ClickedMove: ($, { by }) => {
      const open = openIn($.model, $.props.markdown);
      if (open === null) {
        return $.model;
      }
      const place = Blocks.placeOf(open);
      if (isAtEnd(place, by)) {
        return $.model;
      }
      const next = Blocks.movedAround(open, place.index, place.index + by);
      // The block takes its bar along, and an element that moves in the page loses focus.
      return $.evolve({ open: next, menu: null, isMoved: true })
        .emit(...changes($.props, Blocks.joined(next)))
        .run(HtmlCommand.focus(MoveButton.at(by === -1 ? "up" : "down"), () => Component.noop));
    },
    RequestedMenu: ($, { menu }) => $.evolve({ menu }),
    Reordered: ($, { from, to }) => {
      const { markdown } = $.props;
      const open = openIn($.model, markdown);
      if (open === null) {
        return $.emit(...changes($.props, Blocks.moved(markdown, from, to)));
      }
      const next = Blocks.movedAround(open, from, to);
      return $.evolve({ open: next, isMoved: false }).emit(
        ...changes($.props, Blocks.joined(next)),
      );
    },
    UpdatedSource: ($, { markdown, start }) =>
      $.emit(...changes($.props, markdown, { key: "source", value: markdown.slice(0, start) })),
    ClickedSource: ($) =>
      $.evolve({ open: null, ...settled, source: !$.model.source }).emit(
        ...changes($.props, closedMarkdown(openIn($.model, $.props.markdown), $.props.markdown)),
      ),
  },
  view: (h, model) => {
    const { id, label, markdown, error, kinds, controls = "floating" } = h.props;
    const open = openIn(model, markdown);
    const errorLine =
      error !== null && h.p.class("ui-vellum-error").attr("role", "alert").children(error);
    const sourceToggle = h.button
      .class("ui-vellum-toggle")
      .attrs({ type: "button", "aria-pressed": model.source ? "true" : "false" })
      .on("click", VellumMessage.ClickedSource())
      .children(
        Icon(h, model.source ? TextIcon : SourceCodeIcon),
        model.source ? "Edit as blocks" : "Edit as Markdown",
      );
    if (model.source) {
      return h.div
        .class("ui-vellum")
        .attrs({ "data-controls": controls, "data-source": "" })
        .children(
          h.label.attrs({ for: `${id}-markdown`, style: visuallyHidden }).children(label),
          h.textarea
            .class("ui-vellum-source")
            .attrs({ id: `${id}-markdown`, placeholder: "Write in Markdown…" })
            .value(markdown)
            .on("input", ({ value, selectionStart }) =>
              VellumMessage.UpdatedSource({
                markdown: value,
                start: selectionStart ?? value.length,
              }),
            ),
          errorLine,
          h.div.class("ui-vellum-source-actions").children(sourceToggle),
        );
    }
    const isEmpty = markdown.trim() === "" && open === null;
    return h.div
      .class("ui-vellum")
      .attrs({ role: "group", "aria-label": label, "data-controls": controls })
      .children(
        blocksView(h, model, open, rowsOf(markdown, open)),
        errorLine,
        h.div.class("ui-vellum-add").children(
          isEmpty
            ? [
                h.span.class("ui-vellum-add-label").children("Start with"),
                ...kinds.map((kind) =>
                  h.button
                    .class("ui-vellum-add-kind")
                    .attr("type", "button")
                    .on("click", VellumMessage.ClickedAdd({ kind }))
                    .children(Icon(h, kindIcons[kind]), Blocks.kindLabels[kind]),
                ),
              ]
            : menuView(h, {
                name: "append",
                title: "Add at the end",
                isOpen: model.menu === "append",
                entries: kinds.map((kind) => ({
                  value: kind,
                  label: Blocks.kindLabels[kind],
                  icon: kindIcons[kind],
                  message: VellumMessage.ClickedAdd({ kind }),
                })),
                trigger: (element) =>
                  element
                    .class("ui-vellum-add-kind")
                    .attr("type", "button")
                    .children(Icon(h, Add01Icon), "Add block"),
              }),
          sourceToggle,
        ),
      );
  },
});
