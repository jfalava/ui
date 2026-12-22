import { checkPattern } from "@ui-sdk/core/testing";
import type { Pattern } from "@ui-sdk/core/testing";
import { vi } from "vitest";

/** What Vitest's jsdom environment adds to the globals. */
declare const jsdom: { readonly window: Window };

// jsdom has no layout to scroll, and its events reject the window Vitest puts on the document.
Element.prototype.scrollIntoView = () => undefined;
Object.defineProperty(document, "defaultView", { value: jsdom.window });

/**
 * What UI SDK's checkPattern finds wrong with the element at `selector` in the page, one line a
 * problem, once it is drawn. It presses the pattern's keys, so the element is used, not only read.
 *
 * It needs `@vitest-environment jsdom`: in happy-dom it finds no element by its id. Check popups,
 * such as dialogs and menus, in a browser: jsdom has no top layer and loses their focus.
 */
export const patternProblems = async (selector: string, pattern: Pattern) => {
  const root = await vi.waitFor(() => {
    const found = document.querySelector(selector);
    if (found === null) {
      throw new Error(`Nothing matches ${selector}`);
    }
    return found;
  });
  try {
    await checkPattern(root, pattern);
    return [];
  } catch (error) {
    return String(error)
      .split("\n")
      .filter((line) => line.startsWith("- "));
  }
};
