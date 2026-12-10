import { Html } from "effect/ui/html";

/**
 * View functions the components share: Hugeicons icons and the segmented control class. Classes are Tailwind CSS v4 utilities on @jfalava/ui-brand's tokens plus the surface
 * steps `theme.css` adds (`surface`, `raised`, `nested`, `faint`).
 */

/** A Hugeicons icon, such as `@hugeicons/core-free-icons/Search01Icon`: its SVG elements. */
export type IconData = ReadonlyArray<readonly [string, Readonly<Record<string, string | number>>]>;

/** Hugeicons write attributes in camelCase (`strokeWidth`); SVG reads them hyphenated. */
const hyphenated = (name: string) =>
  name.replaceAll(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`);

/** A Hugeicons icon from its data array, decoration only: the control around it carries the name. */
export const Icon = <M>(
  h: Html.H<M>,
  data: IconData,
  options: Readonly<{ className?: string; strokeWidth?: number }> = {},
) =>
  h.svg
    .attrs({
      xmlns: "http://www.w3.org/2000/svg",
      viewBox: "0 0 24 24",
      fill: "none",
      "aria-hidden": "true",
    })
    .class("size-5 shrink-0", options.className)
    .children(
      data.map(([tag, attributes]) =>
        h
          .el(tag)
          .attrs(
            Object.fromEntries(
              Object.entries(attributes).flatMap(([name, value]) =>
                name === "key"
                  ? []
                  : [
                      [
                        hyphenated(name),
                        name === "strokeWidth" && options.strokeWidth !== undefined
                          ? String(options.strokeWidth)
                          : String(value),
                      ],
                    ],
              ),
            ),
          ),
      ),
    );

/** One segment of a segmented control, such as the omnibar's condition groups. */
export const segment = (isCurrent: boolean) =>
  Html.classNames(
    "m-0 h-7 rounded-md border-0 px-3 py-0 [font-family:inherit] text-[0.8125rem] leading-[inherit] font-medium transition-colors",
    isCurrent
      ? "bg-nested text-foreground"
      : "bg-transparent text-muted-foreground hover:bg-raised hover:text-foreground",
  );
