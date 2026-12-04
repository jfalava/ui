import { Predicate, Schema } from "effect";
import { Component, UiSchema } from "effect/ui";
import { Html, HtmlCommand, Markdown, MarkdownParser } from "effect/ui/html";
import { SortableList } from "effect/ui/kit";

import * as Blocks from "./blocks.ts";

export { BlockKind, kindLabels } from "./blocks.ts";

/**
 * Vellum: a Markdown body edited one block at a time. Every block is rendered until it is
 * clicked, then its Markdown is edited in place, with a bar to turn the block (or only the lines
 * selected in it) into another kind. Handles reorder the blocks, a + under each inserts one, and
 * a row at the end adds one of each kind. The Markdown toggle swaps in one textarea for the
 * whole body, for pasting or bulk edits.
 *
 * The page owns the Markdown: it comes in as `markdown` and every edit goes out as `Changed`.
 * Vellum owns only which block is open. A `markdown` that no longer matches the open block, such
 * as an undo in the page, closes it.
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
});
export type VellumProps = typeof VellumProps.Type;

export const VellumEvents = UiSchema.TaggedEnum({ Changed: { markdown: Schema.String } });
export type VellumEvents = typeof VellumEvents.Type;

const Selection = Schema.Struct({ start: Schema.Int, end: Schema.Int });

export const VellumModel = Schema.Struct({
  /** The block being written, if any. */
  open: Schema.NullOr(Blocks.OpenBlock),
  /** The last selection in the open block, which a kind applies to. */
  selection: Selection,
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
  ClickedInsertBelow: { offset: Schema.Int },
  Reordered: { from: Schema.Int, to: Schema.Int },
  UpdatedSource: { markdown: Schema.String },
  ClickedSource: {},
});
export type VellumMessage = typeof VellumMessage.Type;

const BlockInput = Html.ref("VellumBlock", "textarea");
const focusBlock = HtmlCommand.focus(BlockInput, () => Component.noop);

/** The open block, unless the page's Markdown has moved on without it. */
const openIn = (model: VellumModel, markdown: string) =>
  model.open !== null && Blocks.joined(model.open) === markdown ? model.open : null;

/** The Markdown with the open block closed: an emptied block goes away. */
const closedMarkdown = (open: Blocks.OpenBlock | null, markdown: string) =>
  open === null ? markdown : open.text.trim() ? Blocks.joined(open) : Blocks.withoutBlock(open);

/** `Changed` when `next` differs from what the page has. */
const changes = (props: VellumProps, next: string) =>
  next === props.markdown ? [] : [VellumEvents.Changed({ markdown: next })];

const noSelection = { start: 0, end: 0 };

const VellumDef = Html.component({
  name: "Vellum",
  props: VellumProps,
  model: VellumModel,
  message: VellumMessage,
  events: VellumEvents,
});

const proseClass = Html.classNames(
  "font-serif text-[1.125rem] leading-[1.7] text-foreground [overflow-wrap:anywhere]",
  "[&_h1]:text-[2rem] [&_h2]:text-[1.6rem] [&_h3]:text-[1.25rem] [&_h4]:text-[1.05rem]",
  "[&_:is(h1,h2,h3,h4,h5,h6)]:font-bold [&_:is(h1,h2,h3,h4,h5,h6)]:leading-[1.2]",
  "[&_a]:underline [&_a]:decoration-2 [&_a]:underline-offset-3",
  "[&_code]:rounded-[0.35em] [&_code]:bg-nested [&_code]:px-[0.35em] [&_code]:font-mono [&_code]:text-[0.92em]",
  "[&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-nested [&_pre]:p-4 [&_pre]:text-sm [&_pre]:leading-6 [&_pre_code]:bg-transparent [&_pre_code]:p-0",
  "[&_blockquote]:rounded-lg [&_blockquote]:border-l-4 [&_blockquote]:border-faint/60 [&_blockquote]:bg-foreground/5 [&_blockquote]:px-4 [&_blockquote]:py-[0.6em]",
  "[&_ul]:list-disc [&_ol]:list-decimal [&_:is(ul,ol)]:pl-6 [&_li]:my-[0.4em]",
  "[&_img]:max-w-full [&_img]:rounded-lg [&_hr]:my-6 [&_hr]:h-px [&_hr]:border-0 [&_hr]:bg-nested",
  "[&_table]:w-full [&_table]:font-sans [&_table]:text-sm [&_:is(th,td)]:px-3 [&_:is(th,td)]:py-2 [&_th]:text-left [&_thead_tr]:bg-nested",
);

const blockShell =
  "-mx-3 cursor-text rounded-lg px-3 py-1 transition-colors outline-none hover:bg-surface focus-visible:bg-surface focus-visible:ring-2 focus-visible:ring-ring/60";

const gutterButton =
  "grid size-8 place-items-center rounded-md bg-surface font-sans text-sm text-muted-foreground hover:bg-raised hover:text-foreground";

const smallButton =
  "inline-flex h-9 items-center rounded-md bg-secondary px-3 font-sans text-[0.8125rem] font-medium text-secondary-foreground transition-colors hover:bg-nested";

const kindSegment = (isCurrent: boolean) =>
  Html.classNames(
    "h-7 whitespace-nowrap rounded-md px-3 text-[0.8125rem] font-medium transition-colors",
    isCurrent
      ? "bg-nested text-foreground"
      : "text-muted-foreground hover:bg-raised hover:text-foreground",
  );

type Rendered = Readonly<{ id: string; source: string; start: number; end: number; index: number }>;

/**
 * The blocks of one stretch of the body, with offsets into the whole body. A block's id is its
 * text (and which repeat of that text it is), so it follows the block when the order changes.
 */
const blocksOf = (text: string, offset: number, firstIndex: number): ReadonlyArray<Rendered> => {
  const seen = new Map<string, number>();
  return Blocks.blockRanges(text).map((range, index) => {
    const source = text.slice(range.start, range.end);
    const repeat = seen.get(source) ?? 0;
    seen.set(source, repeat + 1);
    return {
      id: `${repeat}:${source}`,
      source,
      start: offset + range.start,
      end: offset + range.end,
      index: firstIndex + index,
    };
  });
};

/**
 * One block's Markdown, rendered. Declared outside the view and given only the block's text, so
 * `h.lazy` parses a block again only when that text changes, not on every keystroke in another
 * block: parsing is one synchronous step, which holds up the page for as long as it runs.
 */
const rendered = <M>(h: Html.H<M>, source: string) =>
  h.div.class("[&>*]:my-1.5!").children(
    Markdown.viewBlocks(h, MarkdownParser.parseMarkdownLenient(source, { islands: {} }).document, {
      views: {
        // A click anywhere on a block opens it, so its links must not also leave the page.
        // An anchor without `href` is plain text to the browser and to assistive tech.
        Link: (inline, { url }, content) => inline.a.attr("title", url).children(content),
      },
    }),
  );

/** A closed block, rendered as Markdown; a click, Enter or Space opens it. */
const blockView = VellumDef.fragment((h, block: Rendered) =>
  h.div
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
    .class(blockShell, proseClass)
    .children(h.lazy(rendered, block.source)),
);

const insertBelow = VellumDef.fragment((h, block: Rendered) =>
  h.button
    .attrs({ type: "button", "aria-label": "Add a block below", title: "Add a block below" })
    .on("click", VellumMessage.ClickedInsertBelow({ offset: block.end }))
    .class(gutterButton)
    .children("+"),
);

const gutterClass =
  "absolute top-1 right-full mr-5 hidden gap-1 opacity-0 transition-opacity group-hover/block:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100 md:flex";

const openView = VellumDef.fragment((h, open: Blocks.OpenBlock) => {
  const kind = Blocks.kindOf(open.text);
  const inputId = `${h.props.id}-block`;
  return h.div
    .class("-mx-3 my-2 overflow-hidden rounded-lg bg-surface font-sans ring-1 ring-nested")
    .children(
      h.div
        .class("flex items-center gap-1 overflow-x-auto bg-raised p-1.5 [scrollbar-width:none]")
        .children(
          h.div
            .attrs({ role: "group", "aria-label": "Block kind" })
            .class("flex gap-1")
            .children(
              h.props.kinds.map((each) =>
                h.button
                  .attrs({
                    type: "button",
                    title: `Make the selected lines, or the whole block, ${Blocks.kindLabels[each].toLowerCase()}`,
                    "aria-pressed": each === kind ? "true" : "false",
                  })
                  .on("click", VellumMessage.ClickedKind({ kind: each }))
                  .class(kindSegment(each === kind))
                  .children(Blocks.kindLabels[each]),
              ),
            ),
          h.span.class("ml-auto"),
          h.button
            .attr("type", "button")
            .on("click", VellumMessage.ClickedRemove())
            .class(
              "h-7 rounded-md bg-destructive/25 px-2 text-xs font-medium text-destructive hover:bg-destructive/35",
            )
            .children("Remove"),
          h.button
            .attr("type", "button")
            .on("click", VellumMessage.RequestedCloseBlock())
            .class("h-7 rounded-md bg-nested px-2 text-xs font-medium hover:bg-secondary")
            .children("Done"),
        ),
      h.label.attr("for", inputId).class("sr-only").children("Block Markdown"),
      h.textarea
        .ref(BlockInput)
        .attr("id", inputId)
        .value(open.text)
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
        )
        .class(
          "field-sizing-content block min-h-20 w-full resize-none bg-transparent p-3.5 font-mono text-sm leading-6 outline-none placeholder:text-faint",
        ),
      h.p
        .class("px-3.5 pb-2.5 text-xs text-faint")
        .children("Markdown. Select lines first to change only those. Esc to finish."),
    );
});

/** Every block, with handles to reorder them, while none is open. */
const sortableView = VellumDef.fragment((h, blocks: ReadonlyArray<Rendered>) =>
  SortableList(h, {
    props: { items: blocks.map((block) => block.id) },
    onEmit: ({ from, to }) => VellumMessage.Reordered({ from, to }),
    view: (sortable) => {
      const { announcement } = sortable;
      return h.div.children(
        // Reach left over the gutter, so dragging straight down the handles stays inside the list.
        sortable
          .list(h.ul)
          .attr("aria-label", "Blocks")
          .class("m-0 list-none p-0 md:-ml-24 md:pl-24")
          .children(
            blocks.map((block) =>
              sortable
                .item({ element: h.li, id: block.id })
                .class(
                  "group/block relative list-none data-drop-position:ring-2 data-drop-position:ring-ring/50 data-moving:opacity-50",
                )
                .children(
                  h.div
                    .class(gutterClass)
                    .children(
                      sortable
                        .handle({ element: h.button, id: block.id })
                        .attrs({ type: "button", "aria-label": "Move block" })
                        .class(gutterButton, "cursor-grab data-moving:bg-raised")
                        .children("⋮⋮"),
                      insertBelow(h, block),
                    ),
                  blockView(h, block),
                ),
            ),
          ),
        sortable
          .status(h.p.class("sr-only"))
          .children(
            announcement === undefined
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

/** The blocks around the open one, which cannot move until it closes. */
const stretchView = VellumDef.fragment((h, blocks: ReadonlyArray<Rendered>) =>
  h.ul.class("m-0 list-none p-0").children(
    blocks.map((block) =>
      h.li
        .key(block.id)
        .class("group/block relative list-none")
        .children(h.div.class(gutterClass).children(insertBelow(h, block)), blockView(h, block)),
    ),
  ),
);

export const Vellum = VellumDef.make({
  init: () => ({ open: null, selection: noSelection, source: false }),
  update: {
    // Offsets are into the whole body with the open block in place, which is the page's
    // Markdown; so the clicked block opens before the last one closes, and an emptied last
    // block stays as blank lines until the next edit around it.
    RequestedOpenBlock: ($, { start, end }) =>
      $.evolve({ open: Blocks.open($.props.markdown, { start, end }), selection: noSelection }).run(
        focusBlock,
      ),
    UpdatedBlock: ($, { text, start, end }) => {
      const open = openIn($.model, $.props.markdown);
      if (open === null) {
        return $.model;
      }
      const next = { ...open, text };
      return $.evolve({ open: next, selection: { start, end } }).emit(
        ...changes($.props, Blocks.joined(next)),
      );
    },
    UpdatedSelection: ($, { start, end }) => $.evolve({ selection: { start, end } }),
    ClickedKind: ($, { kind }) => {
      const open = openIn($.model, $.props.markdown);
      if (open === null) {
        return $.model;
      }
      const next = Blocks.withKindAt(open, $.model.selection, kind);
      return $.evolve({ open: next, selection: noSelection })
        .emit(...changes($.props, Blocks.joined(next)))
        .run(focusBlock);
    },
    RequestedCloseBlock: ($) =>
      $.evolve({ open: null }).emit(
        ...changes($.props, closedMarkdown(openIn($.model, $.props.markdown), $.props.markdown)),
      ),
    ClickedRemove: ($) => {
      const open = openIn($.model, $.props.markdown);
      return open === null
        ? $.evolve({ open: null })
        : $.evolve({ open: null }).emit(...changes($.props, Blocks.withoutBlock(open)));
    },
    ClickedAdd: ($, { kind }) => {
      const markdown = closedMarkdown(openIn($.model, $.props.markdown), $.props.markdown);
      const next = Blocks.appended(markdown, Blocks.templates[kind]);
      return $.evolve({ open: next, selection: noSelection, source: false })
        .emit(...changes($.props, Blocks.joined(next)))
        .run(focusBlock);
    },
    ClickedInsertBelow: ($, { offset }) => {
      const next = Blocks.insertedAt($.props.markdown, offset);
      return $.evolve({ open: next, selection: noSelection })
        .emit(...changes($.props, Blocks.joined(next)))
        .run(focusBlock);
    },
    // Blocks move only while none is open, so a drop's indexes are the whole body's.
    Reordered: ($, { from, to }) =>
      openIn($.model, $.props.markdown) === null && !$.model.source
        ? $.emit(...changes($.props, Blocks.moved($.props.markdown, from, to)))
        : $.model,
    UpdatedSource: ($, { markdown }) => $.emit(...changes($.props, markdown)),
    ClickedSource: ($) =>
      $.evolve({ open: null, source: !$.model.source }).emit(
        ...changes($.props, closedMarkdown(openIn($.model, $.props.markdown), $.props.markdown)),
      ),
  },
  view: (h, model) => {
    const { id, label, markdown, error, kinds } = h.props;
    const open = openIn(model, markdown);
    const errorLine =
      error !== null &&
      h.p.attr("role", "alert").class("font-sans text-sm text-destructive").children(error);
    const sourceToggle = h.button
      .attrs({ type: "button", "aria-pressed": model.source ? "true" : "false" })
      .on("click", VellumMessage.ClickedSource())
      .class(smallButton, "ml-auto", model.source && "bg-nested")
      .children(model.source ? "Edit as blocks" : "Edit as Markdown");
    if (model.source) {
      return h.div.class("space-y-2").children(
        h.label.attr("for", `${id}-markdown`).class("sr-only").children(label),
        h.textarea
          .attrs({ id: `${id}-markdown`, placeholder: "Write in Markdown…" })
          .value(markdown)
          .on("input", ({ value }) => VellumMessage.UpdatedSource({ markdown: value }))
          .class(
            "field-sizing-content block min-h-96 w-full resize-none rounded-lg bg-surface p-4 font-mono text-sm leading-6 outline-none placeholder:text-faint",
          ),
        errorLine,
        h.div.class("flex").children(sourceToggle),
      );
    }
    const isEmpty = markdown.trim() === "" && open === null;
    return h.div.attrs({ role: "group", "aria-label": label }).children(
      ...(open === null
        ? [sortableView(h, blocksOf(markdown, 0, 0))]
        : (() => {
            const before = blocksOf(open.before, 0, 0);
            const after = blocksOf(
              open.after,
              open.before.length + open.text.length,
              before.length + 1,
            );
            return [stretchView(h, before), openView(h, open), stretchView(h, after)];
          })()),
      errorLine,
      h.div
        .class("flex flex-wrap items-center gap-2 pt-4 font-sans")
        .children(
          h.span.class("mr-1 text-sm text-faint").children(isEmpty ? "Start with" : "Add"),
          ...kinds.map((kind) =>
            h.button
              .attr("type", "button")
              .on("click", VellumMessage.ClickedAdd({ kind }))
              .class(smallButton)
              .children(Blocks.kindLabels[kind]),
          ),
          sourceToggle,
        ),
    );
  },
});
