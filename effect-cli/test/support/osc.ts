const ESC = String.fromCharCode(27);

/** Payloads of every complete `ESC ] <code> ; payload ESC \` sequence in `text`, in order. */
export const oscPayloads = (text: string, code: string): string[] => {
  const opener = `${ESC}]${code};`;

  return text
    .split(`${ESC}\\`)
    .slice(0, -1)
    .flatMap((segment) => {
      const start = segment.lastIndexOf(opener);
      const payload = segment.slice(start + opener.length);

      return start === -1 || payload.includes(ESC) ? [] : [payload];
    });
};

/** OSC 7501 records with `title` and `msg` decoded. */
export const statusRecords = (text: string): Record<string, string>[] =>
  oscPayloads(text, "7501").map((payload) => {
    const fields = Object.fromEntries(
      payload.split(":").map((pair) => {
        const equals = pair.indexOf("=");

        return [pair.slice(0, equals), pair.slice(equals + 1)];
      }),
    );

    for (const key of ["title", "msg"]) {
      const value = fields[key];

      if (value !== undefined) {
        fields[key] = Buffer.from(value, "base64").toString("utf8");
      }
    }

    return fields;
  });

export const required = <T>(value: T | null | undefined, label: string): T => {
  if (value === undefined || value === null) {
    throw new Error(`Expected ${label} to be present`);
  }

  return value;
};
