// @vitest-environment happy-dom
// TanStack Hotkeys listens on the document, so the keys go through a real DOM.
import { getHotkeyManager } from "@tanstack/hotkeys";
import { Effect, Fiber, Stream } from "effect";
import { afterEach, describe, expect, it, vi } from "vitest";

import { historyBindings } from "../src/folio.ts";
import {
  commandBindings,
  commandChord,
  isMac,
  labelOf,
  resolveMod,
  stream,
} from "../src/hotkeys.ts";
import type { Binding, HotkeyChord } from "../src/hotkeys.ts";

/** Presses a chord such as `Control+Shift+Z` on `target`, as the browser reports it. */
const press = (chord: string, target: EventTarget = document.body) => {
  const parts = chord.split("+");
  const key = parts.at(-1) ?? "";
  const has = (modifier: string) => parts.includes(modifier);
  const letter = key.length === 1;
  const event = new KeyboardEvent("keydown", {
    key: letter ? (has("Shift") ? key.toUpperCase() : key.toLowerCase()) : key,
    code: letter ? `Key${key.toUpperCase()}` : key,
    ctrlKey: has("Control"),
    altKey: has("Alt"),
    shiftKey: has("Shift"),
    metaKey: has("Meta"),
    bubbles: true,
    cancelable: true,
  });
  // happy-dom reports AltGr as held for any Ctrl+Alt press, where Linux and macOS browsers report
  // it only for the AltGr key; TanStack would then read Ctrl+Alt+S as AltGr typing a character.
  const modifierState = event.getModifierState.bind(event);
  Object.defineProperty(event, "getModifierState", {
    value: (key: string) => key !== "AltGraph" && modifierState(key),
  });
  target.dispatchEvent(event);
  return event;
};

const running: Array<Fiber.Fiber<void>> = [];

/** Runs `stream`, collecting its Messages, once its bindings are registered. */
const subscribe = async <M>(bindings: ReadonlyArray<Binding<M>>, registered: number) => {
  const got: Array<M> = [];
  const fiber = Effect.runFork(
    Stream.runForEach(stream({ bindings }), (message) => Effect.sync(() => got.push(message))),
  );
  running.push(fiber);
  await vi.waitFor(() => expect(getHotkeyManager().getRegistrationCount()).toBe(registered));
  return { got, stop: () => Effect.runPromise(Fiber.interrupt(fiber)) };
};

/** Stops what a failed test left running, so its bindings don't fire in the next one. */
afterEach(async () => {
  await Effect.runPromise(Fiber.interruptAll(running.splice(0)));
  document.body.replaceChildren();
});

describe("stream", () => {
  it("emits each enabled binding's Message while subscribed, and unbinds when it stops", async () => {
    const { got, stop } = await subscribe<string>(
      [
        { keys: "Escape", mapEvent: () => "escape" },
        { keys: "Control+J", mapEvent: () => "j", preventDefault: false },
        { keys: "Control+K", mapEvent: () => "disabled", isEnabled: false },
      ],
      2,
    );
    press("Control+K");
    const escape = press("Escape");
    const j = press("Control+J");
    await vi.waitFor(() => expect(got).toEqual(["escape", "j"]));
    expect(escape.defaultPrevented).toBe(true);
    expect(j.defaultPrevented).toBe(false);

    await stop();
    expect(getHotkeyManager().getRegistrationCount()).toBe(0);
    expect(press("Escape").defaultPrevented).toBe(false);
  });

  it("stays quiet in inputs unless whileTyping is Allow, as the history keys are", async () => {
    const { got } = await subscribe<string>(
      [{ keys: "Control+K", mapEvent: () => "k" }, ...historyBindings("undo", "redo")],
      4,
    );
    const input = document.createElement("input");
    document.body.append(input);
    input.focus();
    press("Control+K", input);
    press(resolveMod("Mod+Z"), input);
    press("Control+Y", input);
    // The same chord once nothing is typed into, so a quiet press above would show up before it.
    input.blur();
    press("Control+K");
    await vi.waitFor(() => expect(got).toEqual(["undo", "redo", "k"]));
  });
});

describe("commandBindings", () => {
  it("binds an app command on both Ctrl+Alt and Ctrl+Meta, in inputs too", async () => {
    const { got } = await subscribe(
      commandBindings("S", () => "save"),
      2,
    );
    const input = document.createElement("input");
    document.body.append(input);
    input.focus();
    press("Control+Alt+S", input);
    press("Control+Meta+S", input);
    await vi.waitFor(() => expect(got).toEqual(["save", "save"]));
    // The hint shows the local one.
    expect(commandChord("S")).toBe(isMac ? "Control+Meta+S" : "Control+Alt+S");
  });
});

describe("labels", () => {
  it("spells Mod as the platform's key, and labels a chord as the platform names its keys", () => {
    const chord: HotkeyChord = "Mod+Shift+Z";
    expect(resolveMod(chord)).toBe(isMac ? "Meta+Shift+Z" : "Control+Shift+Z");
    expect(labelOf(chord)).toBe(isMac ? "⇧⌘Z" : "Ctrl+Shift+Z");
  });
});
