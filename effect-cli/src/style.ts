/**
 * The shared text vocabulary: status lines, keys, hashes, headings and the glyphs every other
 * module draws with. Glyph sets are chosen at runtime; ASCII is for output that agents read.
 */
import { Config, Context } from "effect";
import pc from "picocolors";

export const glyphSetNames = ["nerd", "unicode", "ascii"] as const;

export type GlyphSetName = (typeof glyphSetNames)[number];

export interface Glyphs {
  readonly success: string;
  readonly failure: string;
  readonly info: string;
  readonly note: string;
  readonly warning: string;
  readonly error: string;
  /** The phase a live progress region is in. */
  readonly activity: string;
  /** The current item, one level below the phase. */
  readonly item: string;
  /** The current subprocess, one level below the item. */
  readonly detail: string;
  readonly bullet: string;
  readonly barComplete: string;
  readonly barIncomplete: string;
  readonly ellipsis: string;
  /** An empty value, such as a blank table cell. */
  readonly none: string;
  /** Prompt choices and answers. */
  readonly pointer: string;
  readonly pointerSmall: string;
  readonly checkboxOn: string;
  readonly checkboxOff: string;
  readonly arrowUp: string;
  readonly arrowDown: string;
  /** Table borders use Unicode box drawing rather than `+`, `-` and `|`. */
  readonly boxDrawing: boolean;
}

/** Status glyphs are one terminal cell wide, so continuation lines indent by four columns. */
export const glyphSets: Readonly<Record<GlyphSetName, Glyphs>> = {
  nerd: {
    success: "✓",
    failure: "✗",
    info: "󰋼",
    note: "󰎞",
    warning: "󰀪",
    error: "󰅚",
    activity: "󰔛",
    item: "󰌗",
    detail: "󰒓",
    bullet: "•",
    barComplete: "━",
    barIncomplete: "─",
    ellipsis: "…",
    none: "—",
    pointer: "❯",
    pointerSmall: "›",
    checkboxOn: "󰄲",
    checkboxOff: "󰄱",
    arrowUp: "↑",
    arrowDown: "↓",
    boxDrawing: true,
  },
  unicode: {
    success: "✓",
    failure: "✗",
    info: "ℹ",
    note: "›",
    warning: "⚠",
    error: "✗",
    activity: "◆",
    item: "↳",
    detail: "·",
    bullet: "•",
    barComplete: "━",
    barIncomplete: "─",
    ellipsis: "…",
    none: "—",
    pointer: "❯",
    pointerSmall: "›",
    checkboxOn: "☒",
    checkboxOff: "☐",
    arrowUp: "↑",
    arrowDown: "↓",
    boxDrawing: true,
  },
  ascii: {
    success: "+",
    failure: "x",
    info: "i",
    note: "-",
    warning: "!",
    error: "x",
    activity: "*",
    item: ">",
    detail: "-",
    bullet: "-",
    barComplete: "#",
    barIncomplete: "-",
    ellipsis: "...",
    none: "-",
    pointer: ">",
    pointerSmall: ">",
    checkboxOn: "[x]",
    checkboxOff: "[ ]",
    arrowUp: "^",
    arrowDown: "v",
    boxDrawing: false,
  },
};

export type Colors = ReturnType<typeof pc.createColors>;

export interface StyleOptions {
  /** A set name or a custom set. Default: `nerd`. */
  readonly glyphs?: GlyphSetName | Glyphs;
  /** Default: picocolors' detection (`NO_COLOR`, `FORCE_COLOR`, TTY, `TERM=dumb`). */
  readonly color?: boolean;
}

export interface Ui {
  readonly glyphs: Glyphs;
  /** Whether this style writes colour; prompts and help follow it. */
  readonly color: boolean;
  readonly colors: Colors;
  success(message: string): string;
  key(value: string): string;
  hash(value: string): string;
  muted(value: string): string;
  heading(value: string): string;
  /** Status lines indent two columns; continuation lines align under the text. */
  info(message: string): string;
  note(message: string): string;
  warning(message: string): string;
  error(message: string): string;
  /** A failed command's headline, such as `✗ remote setup failed`. */
  failed(title: string): string;
  /** `  Hint  <text>`, the next step after a failure. */
  hint(text: string): string;
}

const statusLine = (icon: string, color: (value: string) => string, message: string): string =>
  message
    .replaceAll(/\r\n?/g, "\n")
    .replaceAll(/\n+$/g, "")
    .split("\n")
    .map((line, index) => (index === 0 ? `  ${color(icon)} ${line}` : `    ${line}`))
    .join("\n");

export const makeUi = (options: StyleOptions = {}): Ui => {
  const glyphs =
    typeof options.glyphs === "object" ? options.glyphs : glyphSets[options.glyphs ?? "nerd"];
  const color = options.color ?? pc.isColorSupported;
  const colors = pc.createColors(color);

  return {
    glyphs,
    color,
    colors,
    success: (message) => `${colors.green(glyphs.success)} ${message}`,
    key: (value) => colors.cyan(value),
    hash: (value) => colors.yellow(value),
    muted: (value) => colors.dim(value),
    heading: (value) => colors.bold(value),
    info: (message) => statusLine(glyphs.info, colors.cyan, message),
    note: (message) => statusLine(glyphs.note, colors.blue, message),
    warning: (message) => statusLine(glyphs.warning, colors.yellow, message),
    error: (message) => statusLine(glyphs.error, colors.red, message),
    failed: (title) => colors.red(colors.bold(`${glyphs.failure} ${title}`)),
    hint: (text) => `  ${colors.dim("Hint")}  ${text}`,
  };
};

/** The invocation's style. Defaults to Nerd Font glyphs with detected colour. */
export const Style = Context.Reference<Ui>("@jfalava/ui-effect-cli/style/Style", {
  defaultValue: () => makeUi(),
});

/** Reads a glyph set name, such as `MANIFOLD_GLYPHS=ascii`, through the current ConfigProvider. */
export const glyphSetConfig = (name: string): Config.Config<GlyphSetName> =>
  Config.Literals(glyphSetNames, name);
