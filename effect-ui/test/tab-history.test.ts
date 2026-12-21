import { Option, Schema } from "effect";
import { describe, expect, it } from "vitest";

import * as TabHistory from "../src/tab-history.ts";
import * as W from "../src/workspace.ts";

// Routes are paths here, and /gone stands for a page the app no longer has.
const tabs = TabHistory.make<string>({
  href: (route) => route,
  resolve: (href) => (href === "/gone" ? Option.none() : Option.some(href)),
  home: "/",
  isHome: (route) => route === "/",
});
type Tabs = TabHistory.TabSet<string>;

const shown = (set: Tabs) => tabs.current(W.activePane(set));
const pages = (set: Tabs) => set.groups.map((group) => W.panesOf(group).map(tabs.current));
/** What the router reports after a link is followed. */
const visit = (set: Tabs, route: string) =>
  tabs.follow(set, { route, action: "push", index: set.index + 1 });

/** /a → /b in t0, and /c on screen in t1. */
const two = () => tabs.open(visit(tabs.initial("/a", 0), "/b").set, "/c", true).set;

describe("tab history", () => {
  it("moves only the focused tab on Back, and corrects the URL the browser popped to", () => {
    const visited = visit(two(), "/d").set;
    const back = tabs.follow(visited, { route: "/b", action: "pop", index: visited.index - 1 });
    expect(pages(back.set)).toEqual([["/b"], ["/c"]]);
    expect(back.url).toEqual(Option.some("/c"));
  });

  it("replaces the URL when tabs switch and pushes it when the focused tab navigates", () => {
    const switched = tabs.select(two(), "g0");
    expect(switched.url).toEqual(Option.some("/b"));
    expect(switched.push).toBeUndefined();
    const navigated = tabs.show(switched.set, "/e");
    expect(navigated.url).toEqual(Option.some("/e"));
    expect(navigated.push).toBe(true);
    expect(pages(navigated.set)).toEqual([["/e"], ["/c"]]);
  });

  it("opens a locked tab's links in a new tab, until the limit refuses them", () => {
    const locked = tabs.toggleLock(two(), "t1");
    expect(pages(visit(locked, "/d").set)).toEqual([["/b"], ["/c"], ["/d"]]);
    let full = locked;
    while (W.paneCount(full) < W.defaults.maxPanes) {
      full = tabs.open(full, `/${full.next}`, false).set;
    }
    const refused = visit(full, "/d");
    expect(refused.full).toBe(true);
    // The browser already shows /d, so the URL goes back to the locked page.
    expect(refused.url).toEqual(Option.some("/c"));
  });

  it("keeps one lone Home, which the last tab goes back to", () => {
    const withHome = tabs.open(two(), "/", true).set;
    const again = tabs.open(tabs.select(withHome, "g0").set, "/", true).set;
    expect(pages(again)).toEqual(pages(withHome));
    expect(shown(again)).toBe("/");
    const last = tabs.close(tabs.rename(tabs.initial("/a", 0), "g0", "Mine"), "t0");
    expect(last.url).toEqual(Option.some("/"));
    expect(last.set.groups).toEqual([W.single("g0", { id: "t0", history: ["/"], at: 0 })]);
  });

  it("restores saved tabs around the loaded one, keeping its ids and dropping lost pages", () => {
    const split = tabs.dock(visit(two(), "/gone").set, "t1", "t0", "right").set;
    const text = TabHistory.encodeSaved(tabs.save(tabs.toggleLock(split, "t0")));
    const saved = Option.getOrThrow(TabHistory.decodeSaved(text));
    const loaded = tabs.initial("/c", 7);
    const restored = tabs.restore(loaded, saved);
    expect(pages(restored)).toEqual([["/b", "/c"]]);
    expect(W.activePane(restored).id).toBe("t0");
    expect(restored.index).toBe(7);
    expect(W.panesOf(restored.groups[0])[0]?.locked).toBe(true);
    // The same workspace, loaded on a page it does not hold.
    expect(pages(tabs.restore(tabs.initial("/x", 0), saved))).toEqual([["/b", "/c"], ["/x"]]);
    expect(TabHistory.decodeSaved("{}")).toEqual(Option.none());
  });

  it("describes the live set for a model", () => {
    const { TabSet } = TabHistory.schema(Schema.String);
    const json = Schema.fromJsonString(TabSet);
    expect(Schema.decodeSync(json)(Schema.encodeSync(json)(two()))).toEqual(two());
  });
});
