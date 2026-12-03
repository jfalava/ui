import { Html } from "effect/ui/html";

/**
 * View functions Omnibar and Vellum share: Hugeicons icons, key caps and the segmented control
 * class. Classes are Tailwind CSS v4 utilities on @jfalava/ui-brand's tokens plus the surface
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

/**
 * Keys as caps. `muted` sits on the page or a raised surface; `onFill` sits on a coloured button
 * and takes its text colour.
 */
export const Kbd = <M>(
  h: Html.H<M>,
  keys: ReadonlyArray<string>,
  tone: "muted" | "onFill" = "muted",
) =>
  h.kbd
    .class("inline-flex items-center gap-0.5")
    .children(
      keys.map((key) =>
        h.kbd
          .class(
            "inline-flex h-5 min-w-5 items-center justify-center rounded-sm px-1 text-xs font-medium",
            tone === "muted" ? "bg-nested text-muted-foreground" : "bg-current/15",
          )
          .children(key),
      ),
    );

/** Apple platforms, whose shortcuts use ⌘ where others use Ctrl. */
export const isMac =
  typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/u.test(navigator.platform);

/**
 * A shortcut in `aria-keyshortcuts` syntax, where `Mod` stands for ⌘ on Apple platforms and
 * Ctrl elsewhere: `Mod+Shift+Z` becomes `Meta+Shift+Z` or `Control+Shift+Z`.
 */
export const resolveMod = (shortcut: string) =>
  shortcut.replace(/\bMod\b/u, isMac ? "Meta" : "Control");

const keyNames = new Map(
  isMac
    ? [
        ["Meta", "⌘"],
        ["Control", "⌃"],
        ["Alt", "⌥"],
        ["Shift", "⇧"],
      ]
    : [["Control", "Ctrl"]],
);

/** A shortcut (`Mod+Shift+Z`) as the caps to draw, as the platform names its keys. */
export const keysOf = (shortcut: string) =>
  resolveMod(shortcut)
    .split("+")
    .map((key) => keyNames.get(key) ?? (key.length === 1 ? key.toUpperCase() : key));

/** A shortcut as one string, for tooltips: `⌘⇧Z` on Apple platforms, `Ctrl+Shift+Z` elsewhere. */
export const labelOf = (shortcut: string) => keysOf(shortcut).join(isMac ? "" : "+");

/**
 * A shortcut hint beside a button's label. Hidden from assistive tech, which reads the button's
 * `aria-keyshortcuts` instead, and below `from`, where there is no keyboard to use it with.
 */
export const ShortcutHint = <M>(
  h: Html.H<M>,
  shortcut: string,
  tone: "muted" | "onFill" = "onFill",
  from: "lg" | "xl" = "lg",
) =>
  h.span
    .attr("aria-hidden", "true")
    .class(from === "lg" ? "hidden lg:contents" : "hidden xl:contents")
    .children(Kbd(h, keysOf(shortcut), tone));

/** One segment of a segmented control, such as the omnibar's condition groups. */
export const segment = (isCurrent: boolean) =>
  Html.classNames(
    "h-8 rounded-md px-3 text-[0.8125rem] font-medium transition-colors",
    isCurrent
      ? "bg-nested text-foreground"
      : "text-muted-foreground hover:bg-raised hover:text-foreground",
  );
