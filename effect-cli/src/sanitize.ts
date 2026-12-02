/**
 * Terminal text sanitizing for labels, titles and program-status metadata, and for retained
 * output that mixes our own styling with remote text.
 */

const utf8Bytes = (codePoint: number): number =>
  codePoint < 0x80 ? 1 : codePoint < 0x8_00 ? 2 : codePoint < 0x1_00_00 ? 3 : 4;

/** UTF-8 length of `text`, without Node's `Buffer`. */
export const utf8Length = (text: string): number => {
  let bytes = 0;

  for (const character of text) {
    bytes += utf8Bytes(character.codePointAt(0) ?? 0);
  }

  return bytes;
};

/**
 * One line of plain text, at most `limit` UTF-8 bytes, cut at a character boundary. C0, DEL, C1
 * and bidi overrides become spaces, so titles and provider text cannot inject terminal commands
 * or reorder what is shown; runs of whitespace collapse to one space.
 */
export const terminalText = (text: string, limit = 192): string => {
  const cleaned = text
    // oxlint-disable-next-line no-control-regex -- Sanitize OSC metadata and live labels.
    .replaceAll(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, " ")
    .replaceAll(/\s+/g, " ")
    .trim();

  let result = "";
  let bytes = 0;

  for (const character of cleaned) {
    bytes += utf8Bytes(character.codePointAt(0) ?? 0);

    if (bytes > limit) {
      break;
    }

    result += character;
  }

  return result;
};

/**
 * Retained output mixes our own styling with titles and provider text. Keep line breaks, tabs,
 * colour (SGR) sequences and OSC 8 hyperlinks; drop every other control character, so remote
 * text cannot move the cursor, clear the screen, retitle the window or write the clipboard.
 */
export const retainedOutput = (text: string): string =>
  text.replaceAll(
    // oxlint-disable-next-line no-control-regex -- Sanitize text that reaches the terminal.
    /\u001b\[[0-9;]*m|\u001b\]8;;[^\u0000-\u001f\u007f-\u009f]*\u0007|[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,
    (match) => (match.length > 1 ? match : ""),
  );
