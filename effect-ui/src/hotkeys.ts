import { detectPlatform, formatForDisplay, getHotkeyManager } from "@tanstack/hotkeys";
import type { HotkeyChord, Key } from "@tanstack/hotkeys";
import { Effect, Queue, Stream } from "effect";
import type { Html } from "effect/ui/html";

export type { HotkeyChord } from "@tanstack/hotkeys";

/**
 * Keyboard shortcuts for Effect UI apps through TanStack Hotkeys, which matches chords the way
 * each platform types them (Option rewrites `key` on macOS; hand-written listeners miss that).
 * `stream` turns a binding table into a Stream of Messages for a Subscription, and the key caps
 * and hints show a shortcut as the user's platform names its keys.
 *
 * Shortcuts are chords such as `Mod+Shift+Z`, where `Mod` is ⌘ on Apple platforms and Ctrl
 * elsewhere.
 */

export type Binding<M> = Readonly<{
  keys: HotkeyChord;
  mapEvent: (event: KeyboardEvent) => M;
  isEnabled?: boolean;
  /** `Allow` fires inside inputs, textareas and contenteditable too. Defaults to `Suppress`. */
  whileTyping?: "Suppress" | "Allow";
  preventDefault?: boolean;
}>;

/**
 * The Messages a binding table produces while subscribed, for
 * `Subscription.make(key, stream({ bindings }))`.
 * The bindings are registered when the Subscription starts and removed when it stops.
 */
export const stream = <M>({
  bindings,
}: Readonly<{ bindings: ReadonlyArray<Binding<M>> }>): Stream.Stream<M> =>
  Stream.callback<M>((queue) =>
    Effect.acquireRelease(
      Effect.sync(() =>
        bindings
          .filter((binding) => binding.isEnabled !== false)
          .map((binding) =>
            getHotkeyManager().register(
              binding.keys,
              (event) => {
                Queue.offerUnsafe(queue, binding.mapEvent(event));
              },
              {
                ignoreInputs: binding.whileTyping !== "Allow",
                preventDefault: binding.preventDefault ?? true,
                // Other listeners (component key handlers, dialogs) still see the key.
                stopPropagation: false,
                // A page and its app can bind one chord with different lifetimes.
                conflictBehavior: "allow",
              },
            ),
          ),
      ),
      (handles) =>
        Effect.sync(() => {
          for (const handle of handles) {
            handle.unregister();
          }
        }),
    ),
  );

// APP COMMANDS

/** Apple platforms, whose shortcuts use ⌘ where others use Ctrl. */
export const isMac = typeof navigator !== "undefined" && detectPlatform() === "mac";

/**
 * An app command's chord on this platform: the key on Ctrl+Alt, or Ctrl+⌘ on macOS, where
 * Option types characters. Chorded, so commands fire while typing without taking a letter.
 */
export const commandChord = (key: Key): HotkeyChord =>
  isMac ? `Control+Meta+${key}` : `Control+Alt+${key}`;

/**
 * An app command bound on both platforms' chords, so a habit from either works; hints show the
 * local one (`commandChord`).
 */
export const commandBindings = <M>(key: Key, mapEvent: () => M): ReadonlyArray<Binding<M>> =>
  [`Control+Alt+${key}` as const, `Control+Meta+${key}` as const].map((keys) => ({
    keys,
    whileTyping: "Allow",
    mapEvent,
  }));

// SHOWING SHORTCUTS

/** `Mod` spelled out, for `aria-keyshortcuts`, which has no platform-adaptive modifier. */
export const resolveMod = (shortcut: HotkeyChord) =>
  shortcut.replace(/\bMod\b/u, isMac ? "Meta" : "Control");

/** A shortcut's keys as the platform labels them: `["Ctrl", "Shift", "Z"]` or `["⇧", "⌘", "Z"]`. */
export const keysOf = (shortcut: HotkeyChord): ReadonlyArray<string> =>
  formatForDisplay(shortcut, { parts: true });

/** A shortcut as one string, for tooltips: `Ctrl+Shift+Z` or `⇧⌘Z`. */
export const labelOf = (shortcut: HotkeyChord) => keysOf(shortcut).join(isMac ? "" : "+");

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
            "box-border inline-flex h-5 min-w-5 items-center justify-center rounded-sm px-1 text-xs font-medium",
            tone === "muted" ? "bg-nested text-muted-foreground" : "bg-current/15",
          )
          .children(key),
      ),
    );

/**
 * A shortcut hint beside a button's label. Hidden from assistive tech, which reads the button's
 * `aria-keyshortcuts` instead, and below `from`, where there is no keyboard to use it with.
 */
export const ShortcutHint = <M>(
  h: Html.H<M>,
  shortcut: HotkeyChord,
  tone: "muted" | "onFill" = "onFill",
  from: "lg" | "xl" = "lg",
) =>
  h.span
    .attr("aria-hidden", "true")
    .class(from === "lg" ? "hidden lg:contents" : "hidden xl:contents")
    .children(Kbd(h, keysOf(shortcut), tone));
