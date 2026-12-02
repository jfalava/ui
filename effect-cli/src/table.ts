/**
 * Tables and key-value lists for human-readable command output, ported from machine-memory's
 * pretty printer. Borders follow the glyph set: box drawing, or `+`, `-` and `|` for ASCII.
 */
import stringWidth from "string-width";
import { getBorderCharacters, table } from "table";

// oxlint-disable-next-line anti-slop-effect/no-service-constructor-imports -- Plain renderers take an optional Ui; makeUi() is the same default Style provides.
import { makeUi } from "./style.ts";
import type { Ui } from "./style.ts";

/** A JSON-shaped value a cell can show. */
export type CellValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly CellValue[]
  | { readonly [key: string]: CellValue };

const isRecord = (value: CellValue): value is { readonly [key: string]: CellValue } =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Cuts `value` to `maxLength` characters, ending with the glyph set's ellipsis. */
export const truncate = (value: string, maxLength: number, ui: Ui = makeUi()): string => {
  const { ellipsis } = ui.glyphs;

  return value.length <= maxLength
    ? value
    : `${value.slice(0, Math.max(0, maxLength - ellipsis.length))}${ellipsis}`;
};

/**
 * One line for any value: arrays join with `, `, objects as `key=value`, whitespace collapses,
 * and empty values show the glyph set's `none`.
 */
export const compact = (value: CellValue, maxLength = 64, ui: Ui = makeUi()): string => {
  const { none } = ui.glyphs;

  if (value === null || value === undefined) {
    return none;
  }

  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return truncate(String(value).replaceAll(/\s+/g, " ").trim(), maxLength, ui) || none;
  }

  if (isRecord(value)) {
    return (
      Object.entries(value)
        .map(([key, item]) => `${key}=${compact(item, 32, ui)}`)
        .join(", ") || none
    );
  }

  return value.map((item) => compact(item, maxLength, ui)).join(", ") || none;
};

/** `memory_type` → `Memory Type`. */
export const titleCase = (value: string): string =>
  value.replaceAll("_", " ").replaceAll(/\b\w/g, (letter) => letter.toUpperCase());

/** Word-wraps `value` to lines of at most `maxWidth` characters; a longer word keeps its own line. */
export const wrapText = (value: string, maxWidth: number): string[] => {
  const lines: string[] = [];
  let current = "";

  for (const word of value.replaceAll(/\s+/g, " ").trim().split(" ")) {
    if (!word) {
      continue;
    }

    if (current && current.length + 1 + word.length <= maxWidth) {
      current += ` ${word}`;
    } else {
      if (current) {
        lines.push(current);
      }

      current = word;
    }
  }

  if (current) {
    lines.push(current);
  }

  return lines;
};

export interface TableOptions {
  readonly ui?: Ui | undefined;
  /** The widest the table may be, borders included. Default: stdout columns − 2, or 98. */
  readonly maxWidth?: number | undefined;
  /** Content width of each column. Default: the width left over, split evenly. */
  readonly widths?: readonly number[] | undefined;
  /** Characters a cell shows before it is cut. Default: 96. */
  readonly maxCellLength?: number | undefined;
  /** Shown instead of an empty table. Default: `No results.` */
  readonly empty?: string | undefined;
}

/**
 * A bordered table indented two columns, as lines. Headers are bold; cells word-wrap within
 * their column and their text is compacted to one line first.
 */
export const renderTable = (
  headers: readonly string[],
  rows: readonly (readonly CellValue[])[],
  options: TableOptions = {},
): string[] => {
  const ui = options.ui ?? makeUi();

  if (rows.length === 0) {
    return [ui.colors.dim(`  ${options.empty ?? "No results."}`)];
  }

  const terminalWidth = process.stdout.columns || 100;
  const maxWidth = Math.min(options.maxWidth ?? terminalWidth - 2, terminalWidth - 2);
  // A space of padding each side of each cell, plus one border per column and one more.
  const available = Math.max(headers.length * 4, maxWidth - headers.length * 3 - 1);
  const even = Math.max(4, Math.floor(available / headers.length));
  const widths = headers.map((_, index) => Math.max(1, options.widths?.[index] ?? even));
  const maxCellLength = options.maxCellLength ?? 96;

  return table(
    [
      headers.map((header) => ui.colors.bold(header)),
      ...rows.map((row) => headers.map((_, index) => compact(row[index], maxCellLength, ui))),
    ],
    {
      border: getBorderCharacters(ui.glyphs.boxDrawing ? "norc" : "ramac"),
      columns: widths.map((width) => ({ width, wrapWord: true, verticalAlignment: "top" })),
      drawHorizontalLine: () => true,
    },
  )
    .replace(/\n$/, "")
    .split("\n")
    .map((line) => `  ${line}`);
};

const pad = (value: string, width: number): string =>
  value + " ".repeat(Math.max(0, width - stringWidth(value)));

/**
 * Scalar entries as aligned `Label  value` lines, keys title-cased and dimmed. Arrays and
 * objects are left to the caller.
 */
export const renderKeyValues = (
  values: { readonly [key: string]: CellValue },
  ui: Ui = makeUi(),
): string[] => {
  const entries = Object.entries(values).filter(
    ([, value]) => !Array.isArray(value) && !isRecord(value),
  );
  const labels = entries.map(([key]) => titleCase(key));
  const width = Math.max(0, ...labels.map((label) => stringWidth(label)));

  return entries.map(
    ([, value], index) =>
      `  ${ui.colors.dim(pad(labels[index] ?? "", width))}  ${compact(value, 160, ui)}`,
  );
};
