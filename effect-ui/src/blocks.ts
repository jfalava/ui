import { Lexer } from "marked";
import { Schema } from "effect";

/**
 * A Markdown document edited one block at a time while it is stored as one Markdown string.
 *
 * Blocks are the top-level blocks `marked`'s lexer finds, cut at their offsets in the source, so
 * a list or a code fence with blank lines inside stays one block. (Effect's own Markdown parser,
 * which renders each block, reports no offsets.) The open block is held as the text before it,
 * its own text and the text after it: typing a blank line inside it splits nothing until it
 * closes, and everything outside it stays byte-for-byte as stored.
 */
export const OpenBlock = Schema.Struct({
  before: Schema.String,
  text: Schema.String,
  after: Schema.String,
});
export type OpenBlock = typeof OpenBlock.Type;

export type BlockRange = Readonly<{ start: number; end: number }>;

/** Blank lines and link reference definitions sit between blocks; they are not blocks. */
const gaps = new Set(["space", "def"]);

/** `text` with every line end a `\n`, as marked lexes it and a textarea reports it. */
const normalised = (text: string) => text.replaceAll(/\r\n?/gu, "\n");

/**
 * Maps an offset into `normalised(source)` back into `source`: each `\r\n` is one character
 * there and two here.
 */
const offsetsInto = (source: string): ((offset: number) => number) => {
  if (!source.includes("\r")) {
    return (offset) => offset;
  }
  const offsets: Array<number> = [];
  let index = 0;
  while (index < source.length) {
    offsets.push(index);
    index += source[index] === "\r" && source[index + 1] === "\n" ? 2 : 1;
  }
  return (offset) => offsets[offset] ?? source.length;
};

const lexedRanges = (source: string): ReadonlyArray<BlockRange> => {
  const ranges: Array<BlockRange> = [];
  const original = offsetsInto(source);
  let offset = 0;
  // The lexer's `raw` strings add up to the whole normalised source, so their running sum is each
  // offset into it.
  for (const token of new Lexer().lex(source)) {
    const text = token.raw.trimEnd();
    if (!gaps.has(token.type) && text !== "") {
      ranges.push({ start: original(offset), end: original(offset + text.length) });
    }
    offset += token.raw.length;
  }
  return ranges;
};

/**
 * The ranges of the last few texts. Typing in the open block leaves the texts before and after it
 * as they are, so a key lexes neither again. That is two texts for each editor on the page.
 */
const recent = new Map<string, ReadonlyArray<BlockRange>>();
const recentLimit = 8;

/** The top-level blocks of `source`, as offsets into it, each without its trailing blank lines. */
export const blockRanges = (source: string): ReadonlyArray<BlockRange> => {
  const known = recent.get(source);
  if (known !== undefined) {
    return known;
  }
  const ranges = lexedRanges(source);
  recent.set(source, ranges);
  const [oldest] = recent.keys();
  if (oldest !== undefined && recent.size > recentLimit) {
    recent.delete(oldest);
  }
  return ranges;
};

/**
 * The text after a block without its leading blank lines, or nothing when only blank lines
 * follow. The first line keeps its indent, which is Markdown: indented code, a nested list.
 */
const following = (text: string) =>
  text.trim() === "" ? "" : text.replace(/^(?:[^\S\n]*\n)+/u, "");

/** A block with nothing in it to show: no text, or a heading or an image as its template has it. */
const isBlank = (text: string) =>
  /^(?:#{1,6}|!\[\s*\]\(\s*(?:https?:\/\/)?\s*\))?$/u.test(text.trim());

/** The open block's text as the document has it: a blank block is not written. */
const written = ({ text }: OpenBlock) => (isBlank(text) ? "" : text);

export const joined = (block: OpenBlock) => `${block.before}${written(block)}${block.after}`;

/** Where the open block's text is in `joined`. A blank block is an empty range at its place. */
export const rangeOf = (block: OpenBlock): BlockRange => ({
  start: block.before.length,
  end: block.before.length + written(block).length,
});

/**
 * The open block holding `text`. The blank lines that set it apart come with its first text and go
 * with its last, so a blank block changes nothing in the document wherever it is opened, moved or
 * closed.
 */
export const withText = (block: OpenBlock, text: string): OpenBlock => {
  if (isBlank(text) === isBlank(block.text)) {
    return { ...block, text };
  }
  const before = block.before.trimEnd();
  const after = following(block.after);
  return isBlank(text)
    ? { before: before && after ? `${before}\n\n` : before, text, after }
    : { before: before ? `${before}\n\n` : "", text, after: after ? `\n\n${after}` : "" };
};

/** Opens the block at `range`. A blank one that `source` has written leaves it, as an emptied one. */
export const open = (source: string, range: BlockRange): OpenBlock => {
  const around = { before: source.slice(0, range.start), after: source.slice(range.end) };
  const text = source.slice(range.start, range.end);
  return isBlank(text) ? withText({ ...around, text: "written" }, text) : { ...around, text };
};

/** Opens a blank block at `offset`, a block boundary of `source`. */
export const insertedAt = (source: string, offset: number): OpenBlock => ({
  before: source.slice(0, offset),
  text: "",
  after: source.slice(offset),
});

const blankLine = /\n[^\S\n]*\n/u;

/**
 * The blocks `ranges` cuts from `source`, with block `from` at index `to`: each block's index
 * before the move, and the text that follows it in its new place. Only the blocks move: the text
 * between them (blank lines, link definitions) stays put, except that two blocks which were not
 * neighbours get a blank line where a single line end sat, or the first would run into the second
 * as one block.
 */
const rearranged = (
  source: string,
  ranges: ReadonlyArray<BlockRange>,
  from: number,
  to: number,
): ReadonlyArray<Readonly<{ block: number; text: string }>> => {
  const order = ranges.map((_, index) => index);
  order.splice(Math.max(0, to), 0, ...order.splice(from, 1));
  return order.map((block, place) => {
    const body = source.slice(ranges[block]?.start, ranges[block]?.end);
    const next = ranges[place + 1];
    if (next === undefined) {
      return { block, text: body };
    }
    const gap = source.slice(ranges[place]?.end, next.start);
    const isSamePair = block === place && order[place + 1] === place + 1;
    return { block, text: `${body}${isSamePair || blankLine.test(gap) ? gap : "\n\n"}` };
  });
};

/**
 * Moves block `from` so it ends up at index `to`, as a `SortableList` reports a drop: splice it
 * out at `from` and back in at `to`.
 */
export const moved = (source: string, from: number, to: number): string => {
  const ranges = blockRanges(source);
  const first = ranges[0];
  const last = ranges.at(-1);
  if (first === undefined || last === undefined || ranges[from] === undefined) {
    return source;
  }
  const blocks = rearranged(source, ranges, from, to);
  return (
    source.slice(0, first.start) + blocks.map(({ text }) => text).join("") + source.slice(last.end)
  );
};

/** Where the open block sits among the document's blocks, and how many there are with it. */
export const placeOf = (block: OpenBlock) => {
  const index = blockRanges(block.before).length;
  return { index, count: index + 1 + blockRanges(block.after).length };
};

/**
 * `movedAround` for a blank block, at index `blank` among `ranges`, which hold the others: they
 * move as if it were not there, and it opens again at its place among them.
 */
const movedAroundBlank = (
  source: string,
  ranges: ReadonlyArray<BlockRange>,
  blank: number,
  from: number,
  to: number,
): OpenBlock => {
  const passed = from < blank && to >= blank ? -1 : from > blank && to <= blank ? 1 : 0;
  const place = from === blank ? to : blank + passed;
  const blocks =
    from === blank
      ? rearranged(source, ranges, 0, 0)
      : rearranged(source, ranges, from > blank ? from - 1 : from, to > place ? to - 1 : to);
  const textOf = (some: typeof blocks) => some.map(({ text }) => text).join("");
  const lead = source.slice(0, ranges[0]?.start);
  return insertedAt(
    lead + textOf(blocks) + source.slice(ranges.at(-1)?.end),
    lead.length + textOf(blocks.slice(0, place)).length,
  );
};

/**
 * `moved` while a block is open. The open block counts as one block whatever is typed in it, a
 * blank one included, and stays open wherever the move leaves it.
 */
export const movedAround = (block: OpenBlock, from: number, to: number): OpenBlock => {
  const source = joined(block);
  const { start, end } = rangeOf(block);
  const before = blockRanges(block.before);
  const after = blockRanges(block.after).map((range) => ({
    start: end + range.start,
    end: end + range.end,
  }));
  const ranges = [...before, { start, end }, ...after];
  if (ranges[from] === undefined || ranges.length === 1) {
    return block;
  }
  if (start === end) {
    const moved = movedAroundBlank(source, [...before, ...after], before.length, from, to);
    return { ...moved, text: block.text };
  }
  const blocks = rearranged(source, ranges, from, to);
  const place = blocks.findIndex((each) => each.block === before.length);
  const textOf = (some: typeof blocks) => some.map(({ text }) => text).join("");
  return {
    before: source.slice(0, ranges[0]?.start) + textOf(blocks.slice(0, place)),
    text: block.text,
    after: textOf(blocks.slice(place)).slice(block.text.length) + source.slice(ranges.at(-1)?.end),
  };
};

// KINDS

export const BlockKind = Schema.Literals(["text", "heading", "list", "quote", "code", "image"]);
export type BlockKind = typeof BlockKind.Type;

const fence = /^(`{3,}|~{3,})[^\n]*\n([\s\S]*?)\n?\1[ \t]*$/u;
// A marker alone on its line is an empty heading or item.
const headingMarker = /^#{1,6}(?:\s+|$)/u;
const listMarker = /^\s*(?:[-*+]|\d+[.)])(?:\s+|$)/u;
const image = /^!\[([^\]]*)\]\(([^)]*)\)$/u;

export const kindOf = (text: string): BlockKind => {
  const trimmed = normalised(text).trim();
  if (fence.test(trimmed)) {
    return "code";
  }
  if (image.test(trimmed)) {
    return "image";
  }
  if (headingMarker.test(trimmed)) {
    return "heading";
  }
  const lines = trimmed.split("\n");
  if (lines.every((line) => line.startsWith(">"))) {
    return "quote";
  }
  if (listMarker.test(lines[0] ?? "")) {
    return "list";
  }
  return "text";
};

/** The block's words without its Markdown markers. */
const wordsOf = (text: string) => {
  const trimmed = normalised(text).trim();
  const code = fence.exec(trimmed);
  if (code) {
    return code[2] ?? "";
  }
  const picture = image.exec(trimmed);
  if (picture) {
    return picture[1] ?? "";
  }
  return trimmed
    .split("\n")
    .map((line) => line.replace(headingMarker, "").replace(/^>\s?/u, "").replace(listMarker, ""))
    .join("\n");
};

/** Rewrites a block as another kind, keeping its words. */
export const asKind = (text: string, kind: BlockKind): string => {
  const words = wordsOf(text);
  const lines = words.split("\n");
  switch (kind) {
    case "text":
      return words;
    case "heading":
      return `## ${lines.join(" ")}`;
    case "list":
      return lines.map((line) => `- ${line}`).join("\n");
    case "quote":
      return lines.map((line) => `> ${line}`).join("\n");
    case "code":
      return `\`\`\`\n${words}\n\`\`\``;
    case "image":
      return `![${lines.join(" ")}](https://)`;
  }
};

/**
 * Applies `kind` to the lines a selection in the open block touches. A selection over only some
 * lines splits the block: the lines before and after keep their Markdown as blocks of their own,
 * and the converted lines stay open. With no selection, or one over every line, the whole block
 * changes, as does a code block, whose fence cannot be cut. A block that is already `kind` is
 * left as written: rewriting it would only lose what the kind's template has no place for, such
 * as an image's address, a heading's level or a list's numbers.
 */
export const withKindAt = (block: OpenBlock, selection: BlockRange, kind: BlockKind): OpenBlock => {
  // The selection is the textarea's, which counts every line end as one character.
  const text = normalised(block.text);
  const current = kindOf(text);
  if (current === kind) {
    return block;
  }
  const whole = withText(block, asKind(text, kind));
  if (selection.start === selection.end || current === "code") {
    return whole;
  }
  const start = selection.start === 0 ? 0 : text.lastIndexOf("\n", selection.start - 1) + 1;
  // A selection ending at the start of a line (a triple-click) does not take that line.
  const last = text[selection.end - 1] === "\n" ? selection.end - 1 : selection.end;
  const lineEnd = text.indexOf("\n", last);
  const end = lineEnd === -1 ? text.length : lineEnd;
  const head = text.slice(0, start).trimEnd();
  const tail = following(text.slice(end));
  if (head === "" && tail === "") {
    return whole;
  }
  return {
    before: head ? `${block.before}${head}\n\n` : block.before,
    text: asKind(text.slice(start, end), kind),
    after: tail ? `\n\n${tail}${block.after}` : block.after,
  };
};

export const kindLabels: Record<BlockKind, string> = {
  text: "Text",
  heading: "Heading",
  list: "List",
  quote: "Quote",
  code: "Code",
  image: "Image",
};

/** What a new block of each kind starts as. */
export const templates: Record<BlockKind, string> = {
  text: "",
  heading: "## ",
  list: "- ",
  quote: "> ",
  code: "```\n\n```",
  image: "![](https://)",
};

// MARKS

export const Mark = Schema.Literals(["bold", "italic", "link"]);
export type Mark = typeof Mark.Type;

type Marked = Readonly<{ text: string; selection: BlockRange }>;

/** What a line starts with before its words: indent, and quote, list and heading markers. */
const lineMarkers = /^\s*(?:>\s?|(?:[-*+]|\d+[.)]|#{1,6})\s+)*/u;
const wordCharacter = /[\p{L}\p{N}]/u;

/** The word around `caret`, or the caret itself between words. */
const wordAt = (text: string, caret: number): BlockRange => {
  let start = caret;
  let end = caret;
  while (start > 0 && wordCharacter.test(text.charAt(start - 1))) {
    start -= 1;
  }
  while (end < text.length && wordCharacter.test(text.charAt(end))) {
    end += 1;
  }
  return { start, end };
};

/**
 * The words a selection covers, one range a line, without line markers or the spaces at either
 * end: Markdown reads neither `**- one**` nor `**one **` as bold.
 */
const selectedWords = (text: string, selection: BlockRange): ReadonlyArray<BlockRange> => {
  const ranges: Array<BlockRange> = [];
  let offset = 0;
  for (const line of text.split("\n")) {
    const words = offset + (lineMarkers.exec(line)?.[0].length ?? 0);
    const from = Math.max(selection.start, words);
    const selected = text.slice(from, Math.min(selection.end, offset + line.length));
    const start = from + selected.length - selected.trimStart().length;
    const end = start + selected.trim().length;
    if (end > start) {
      ranges.push({ start, end });
    }
    offset += line.length + 1;
  }
  return ranges;
};

const stars = { bold: "**", italic: "*" } as const;
/** A run already in the mark, inside a wider selection. */
const inner = {
  bold: /\*\*(?=\S)([^*]+)(?<=\S)\*\*/gu,
  italic: /(?<!\*)\*(?=\S)([^*]+)(?<=\S)\*(?!\*)/gu,
} as const;

/** How many `*` touch `range` on both sides. */
const starsAround = (text: string, { start, end }: BlockRange) =>
  Math.min(
    /\**$/u.exec(text.slice(0, start))?.[0].length ?? 0,
    /^\**/u.exec(text.slice(end))?.[0].length ?? 0,
  );

/** `range` without the stars at its ends, when they mark all of its words. */
const insideStars = (text: string, range: BlockRange): BlockRange => {
  const selected = text.slice(range.start, range.end);
  const words = selected.replaceAll(/^\*+|\*+$/gu, "");
  const start = range.start + selected.indexOf(words);
  const inside = { start, end: start + words.length };
  return words === "" || words.includes("*") || starsAround(text, inside) === 0 ? range : inside;
};

/** Whether `range` sits in `mark` already: `*` is italic, `**` bold and `***` both. */
const isMarked = (text: string, range: BlockRange, mark: "bold" | "italic") => {
  const count = starsAround(text, range);
  return mark === "bold" ? count >= 2 : count % 2 === 1;
};

/**
 * Puts the selected words in bold or italic, or takes them out when all of them are, line by
 * line. Without a selection it marks the word at the caret, or leaves the caret between the stars.
 * A link takes the first selected line's words, and selects its address to type over.
 */
export const withMark = (source: string, selection: BlockRange, mark: Mark): Marked => {
  // The selection is the textarea's, which counts every line end as one character.
  const text = normalised(source);
  const caret = { start: selection.start, end: selection.start };
  const selected =
    selection.start === selection.end
      ? [wordAt(text, selection.start)]
      : selectedWords(text, selection);
  const ranges = selected.length === 0 ? [caret] : selected;
  if (mark === "link") {
    const { start, end } = ranges[0] ?? caret;
    const address = "https://";
    const from = end + "[](".length;
    return {
      text: `${text.slice(0, start)}[${text.slice(start, end)}](${address})${text.slice(end)}`,
      selection: { start: from, end: from + address.length },
    };
  }
  const star = stars[mark];
  const words = ranges.map((range) => insideStars(text, range));
  const isOn = words.every((range) => isMarked(text, range, mark));
  let next = "";
  let offset = 0;
  const placed: Array<BlockRange> = [];
  for (const range of words) {
    const skips = isMarked(text, range, mark) ? star.length : 0;
    // Marks it anew even when marked already, so a mixed selection ends up all in the mark.
    const body = text.slice(range.start, range.end).replaceAll(inner[mark], "$1");
    next += `${text.slice(offset, range.start - skips)}${isOn ? "" : star}`;
    placed.push({ start: next.length, end: next.length + body.length });
    next += `${body}${isOn ? "" : star}`;
    offset = range.end + skips;
  }
  return {
    text: next + text.slice(offset),
    selection: { start: placed[0]?.start ?? 0, end: placed.at(-1)?.end ?? 0 },
  };
};
