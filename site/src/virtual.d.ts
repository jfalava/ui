/** What `terminal-specimens.ts` draws with effect-cli/ when Vite loads the page. */
declare module "virtual:terminal-specimens" {
  /** The SGR attributes picocolors writes. */
  export type AnsiStyle = "bold" | "dim" | "red" | "green" | "yellow" | "blue" | "cyan";

  export interface AnsiRun {
    readonly text: string;
    readonly styles: ReadonlyArray<AnsiStyle>;
  }

  export interface TerminalSpecimen {
    readonly label: string;
    readonly code: string;
    readonly lines: ReadonlyArray<ReadonlyArray<AnsiRun>>;
  }

  export interface GlyphRow {
    readonly name: string;
    readonly unicode: string;
    readonly ascii: string;
  }

  export const specimens: ReadonlyArray<TerminalSpecimen>;
  export const glyphs: ReadonlyArray<GlyphRow>;
}
