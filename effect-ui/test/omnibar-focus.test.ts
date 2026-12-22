// @vitest-environment jsdom
// These move real focus, so the omnibar is mounted in a document and checked there.
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Omnibar } from "../src/omnibar.ts";
import type { OmnibarProps } from "../src/omnibar.ts";
import { patternProblems } from "./support/pattern.ts";

const props = (focusRequest: number): OmnibarProps => ({
  id: "omni",
  placeholder: "Search everything",
  page: null,
  index: [],
  results: [],
  searching: false,
  big: true,
  shortcut: false,
  focusRequest,
});

const input = () => document.getElementById("omni-input");
const focused = () => vi.waitFor(() => expect(document.activeElement).toBe(input()));
/** Lets the runtime settle, so a focus that should not happen would have happened by now. */
const settled = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 50);
  });

afterEach(() => {
  document.body.replaceChildren();
});

it("follows the combobox pattern", () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const row = (key: string, title: string) => ({
          key,
          kind: "action" as const,
          title,
          meta: "",
          href: `/${key}`,
          thumb: null,
          pills: [],
        });
        const index = [row("posts/new", "New post"), row("tags/new", "New tag")];
        yield* BrowserHost.mountEffect(Omnibar, { ...props(0), big: false, index }, document.body);
        const problems = yield* Effect.promise(() => patternProblems(".ui-omnibar", "combobox"));
        expect(problems).toEqual([]);
      }),
    ),
  ));

describe("Omnibar focusRequest", () => {
  it("focuses on mount with a non-zero value and on each new one, never for 0", () =>
    Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const container = document.createElement("div");
          document.body.append(container);
          const root = yield* BrowserHost.mountEffect(Omnibar, props(1), container);
          yield* Effect.promise(focused);

          const blur = () => input()?.blur();
          yield* Effect.promise(async () => {
            blur();
            // The same value again, as on any other props change, leaves focus alone.
            root.setProps({ ...props(1), searching: true });
            await settled();
            expect(document.activeElement).not.toBe(input());

            root.setProps(props(2));
            await focused();

            blur();
            root.setProps(props(0));
            await settled();
            expect(document.activeElement).not.toBe(input());

            // Back from 0 to a value counts as a new request.
            root.setProps(props(3));
            await focused();
          });
        }),
      ),
    ));

  it("leaves focus alone when mounted with 0", () =>
    Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const container = document.createElement("div");
          document.body.append(container);
          yield* BrowserHost.mountEffect(Omnibar, props(0), container);
          yield* Effect.promise(async () => {
            await vi.waitFor(() => expect(input()).not.toBeNull());
            await settled();
            expect(document.activeElement).not.toBe(input());
          });
        }),
      ),
    ));
});
