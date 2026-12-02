/** @effect-diagnostics nodeBuiltinImport:off */
import { Socket } from "node:net";

const unused = (method: string): never => {
  throw new Error(`TerminalStream.${method} is not used by the progress renderer`);
};

/**
 * A stream with exactly the write and dimension capabilities the progress renderer uses; cursor
 * helpers throw so any new dependency on them is visible.
 */
export class TerminalStream extends Socket implements NodeJS.WriteStream {
  readonly isTTY: boolean;
  columns: number;
  readonly rows = 24;
  readonly #sink: (text: string) => void;

  constructor(columns: number, sink: (text: string) => void, isTTY = true) {
    super();
    this.columns = columns;
    this.isTTY = isTTY;
    this.#sink = sink;
  }

  override _write(
    chunk: Buffer | string,
    _encoding: BufferEncoding,
    callback: (error?: Error | null) => void,
  ): void {
    this.#sink(String(chunk));
    callback();
  }

  clearLine(): boolean {
    return unused("clearLine");
  }

  clearScreenDown(): boolean {
    return unused("clearScreenDown");
  }

  cursorTo(): boolean {
    return unused("cursorTo");
  }

  moveCursor(): boolean {
    return unused("moveCursor");
  }

  getColorDepth(): number {
    return unused("getColorDepth");
  }

  hasColors(): boolean {
    return unused("hasColors");
  }

  getWindowSize(): [number, number] {
    return unused("getWindowSize");
  }
}
