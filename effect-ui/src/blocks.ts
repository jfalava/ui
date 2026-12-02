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

/** The top-level blocks of `source`, as offsets into it, each without its trailing blank lines. */
export const blockRanges = (source: string): ReadonlyArray<BlockRange> => {
  const ranges: Array<BlockRange> = [];
  let offset = 0;
  // The lexer's `raw` strings add up to the whole source, so their running sum is each offset.
  for (const token of new Lexer().lex(source)) {
    const text = token.raw.trimEnd();
    if (!gaps.has(token.type) && text !== "") {
      ranges.push({ start: offset, end: offset + text.length });
    }
    offset += token.raw.length;
  }
  return ranges;
};

export const open = (source: string, range: BlockRange): OpenBlock => ({
  before: source.slice(0, range.start),
  text: source.slice(range.start, range.end),
  after: source.slice(range.end),
});

export const joined = (block: OpenBlock) => `${block.before}${block.text}${block.after}`;

/** The document without the open block, its neighbours separated by one blank line. */
export const withoutBlock = (block: OpenBlock) => {
  const before = block.before.trimEnd();
  const after = block.after.trimStart();
  return before && after ? `${before}\n\n${after}` : `${before}${after}`;
};

/** Opens an empty block at `offset`, a block boundary of `source`. */
export const insertedAt = (source: string, offset: number): OpenBlock => {
  const before = source.slice(0, offset).trimEnd();
  const after = source.slice(offset).trimStart();
  return { before: before ? `${before}\n\n` : "", text: "", after: after ? `\n\n${after}` : "" };
};

/** Opens a new block holding `text` at the end of `source`. */
export const appended = (source: string, text: string): OpenBlock => {
  const before = source.trimEnd();
  return { before: before ? `${before}\n\n` : "", text, after: "" };
};

/**
 * Moves block `from` so it ends up at index `to`, as a `SortableList` reports a drop: splice it
 * out at `from` and back in at `to`. Only the blocks move: the text between them (blank lines,
 * link definitions) stays put.
 */
export const moved = (source: string, from: number, to: number): string => {
  const ranges = blockRanges(source);
  const first = ranges[0];
  const last = ranges.at(-1);
  if (first === undefined || last === undefined || ranges[from] === undefined) {
    return source;
  }
  const bodies = ranges.map(({ start, end }) => source.slice(start, end));
  const between = ranges
    .slice(0, -1)
    .map((range, index) => source.slice(range.end, ranges[index + 1]?.start));
  const moving = bodies[from] ?? "";
  const rest = bodies.filter((_, index) => index !== from);
  const index = Math.max(0, Math.min(rest.length, to));
  const order = [...rest.slice(0, index), moving, ...rest.slice(index)];
  return (
    source.slice(0, first.start) +
    order.map((body, position) => `${body}${between[position] ?? ""}`).join("") +
    source.slice(last.end)
  );
};

// KINDS

export const BlockKind = Schema.Literals(["text", "heading", "list", "quote", "code", "image"]);
export type BlockKind = typeof BlockKind.Type;

const fence = /^(`{3,}|~{3,})[^\n]*\n([\s\S]*?)\n?\1[ \t]*$/u;
const listMarker = /^\s*(?:[-*+]|\d+[.)])\s+/u;
const image = /^!\[([^\]]*)\]\(([^)]*)\)$/u;

export const kindOf = (text: string): BlockKind => {
  const trimmed = text.trim();
  if (fence.test(trimmed)) {
    return "code";
  }
  if (image.test(trimmed)) {
    return "image";
  }
  if (/^#{1,6}\s/u.test(trimmed)) {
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
  const trimmed = text.trim();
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
    .map((line) =>
      line
        .replace(/^#{1,6}\s+/u, "")
        .replace(/^>\s?/u, "")
        .replace(listMarker, ""),
    )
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
 * changes, as does a code block, whose fence cannot be cut.
 */
export const withKindAt = (block: OpenBlock, selection: BlockRange, kind: BlockKind): OpenBlock => {
  const { text } = block;
  const whole = { ...block, text: asKind(text, kind) };
  if (selection.start === selection.end || kindOf(text) === "code") {
    return whole;
  }
  const start = selection.start === 0 ? 0 : text.lastIndexOf("\n", selection.start - 1) + 1;
  // A selection ending at the start of a line (a triple-click) does not take that line.
  const last = text[selection.end - 1] === "\n" ? selection.end - 1 : selection.end;
  const lineEnd = text.indexOf("\n", last);
  const end = lineEnd === -1 ? text.length : lineEnd;
  const head = text.slice(0, start).trimEnd();
  const tail = text.slice(end).trimStart();
  if (head === "" && tail === "") {
    return whole;
  }
  if (kindOf(text) === kind) {
    return block;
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
