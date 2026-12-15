import type { Html } from "effect/ui/html";

/**
 * View pieces the blocks share. The blocks draw no look of their own: each part carries a stable
 * `ui-*` class and its state as ARIA or `data-*` attributes, for the app's CSS to style.
 */

/** A Hugeicons icon, such as `@hugeicons/core-free-icons/Search01Icon`: its SVG elements. */
export type IconData = ReadonlyArray<readonly [string, Readonly<Record<string, string | number>>]>;

/** Hugeicons write attributes in camelCase (`strokeWidth`); SVG reads them hyphenated. */
const hyphenated = (name: string) =>
  name.replaceAll(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`);

/**
 * A Hugeicons icon from its data array, decoration only: the control around it carries the name.
 * It is 1em square by its attributes, which any CSS overrides, as does a `stroke-width` rule on
 * its shapes (`svg *`).
 */
export const Icon = <M>(h: Html.H<M>, data: IconData, className?: string) =>
  h.svg
    .attrs({
      xmlns: "http://www.w3.org/2000/svg",
      viewBox: "0 0 24 24",
      width: "1em",
      height: "1em",
      fill: "none",
      "aria-hidden": "true",
    })
    .class(className)
    .children(
      data.map(([tag, attributes]) =>
        h
          .el(tag)
          .attrs(
            Object.fromEntries(
              Object.entries(attributes).flatMap(([name, value]) =>
                name === "key" ? [] : [[hyphenated(name), String(value)]],
              ),
            ),
          ),
      ),
    );

/**
 * Hides an element but leaves it to assistive tech, inline as the kit hides its own live
 * regions, so it holds without any stylesheet.
 */
export const visuallyHidden =
  "position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0";

/** A boolean as a `data-*` flag: present and empty, or absent. */
export const flag = (isOn: boolean) => (isOn ? "" : undefined);
