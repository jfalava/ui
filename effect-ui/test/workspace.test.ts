import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import * as W from "../src/workspace.ts";

const Document = Schema.Struct({ id: Schema.String, title: Schema.String, dirty: Schema.Boolean });
const document = (title: string) => (id: string) => ({ id, title, dirty: true });
const initial = W.initial(document("notes"));
const split = W.dockNew(initial, document("draft"), "t0", "right");
const read = (title: string, id: string) => document(title)(id);

describe("workspace", () => {
  it("round trips full state including ids and consumer data without a browser index", () => {
    const { Workspace } = W.schema(Document);
    const json = Schema.fromJsonString(Workspace);
    const decoded = Schema.decodeSync(json)(Schema.encodeSync(json)(split));
    expect(decoded).toEqual(split);
    expect(W.activePane(decoded)).toEqual({ id: "t1", title: "draft", dirty: true });
    expect(Schema.is(Workspace)({ ...split, groups: [] })).toBe(false);
  });

  it("copies payload, weights, name and focus with fresh ids", () => {
    const sized = W.resize(split, "g0", { axis: "column", column: 0, index: 0 }, 0.25);
    const named = W.rename(sized, "g0", "  A🌍BC  ", { ...W.defaults, maxName: 2 });
    const copy = W.duplicate(named, "g0");
    expect(W.activeGroup(copy).name).toBe("A🌍");
    expect(W.sizesOf(W.activeGroup(copy)).columns).toEqual([0.5, 1.5]);
    expect(W.activePane(copy)).toEqual({ ...W.activePane(split), id: "t3" });
    expect(W.closeGroup(copy, copy.active).groups).toEqual(named.groups);
    expect(W.sizesOf(W.activeGroup(split)).columns).toEqual([1, 1]);
  });

  it("copies a foreign split after the active tab even when their ids collide", () => {
    const source = W.rename(W.dockNew(split, document("top"), "t0", "top", true), "g0", "Work");
    const group = W.activeGroup(source);
    const target = W.open(initial, document("last"), false);
    const limits = { ...W.defaults, maxPanes: 5 };
    expect(W.copyGroup(target, group, target.active, { ...limits, maxPanes: 4 })).toBe(target);
    expect(W.copyGroup(target, group, target.active, { ...limits, maxColumns: 1 })).toBe(target);
    const moved = W.copyGroup(target, group, target.active, limits);
    expect(moved.groups.map((g) => g.name)).toEqual([undefined, "Work", undefined]);
    expect(W.activeGroup(moved).rowsFirst).toBe(true);
    expect(W.activePane(moved).title).toBe("top");
    expect(new Set(moved.groups.flatMap(W.panesOf).map((p) => p.id)).size).toBe(5);
    expect(W.closeGroup(moved, moved.active).groups).toEqual(target.groups);
  });

  it("keeps pane identity through movement and hands focus to a neighbor on close", () => {
    const moved = W.moveToward(split, "right");
    expect(moved.groups).toHaveLength(2);
    expect(W.activePane(moved)).toBe(W.activePane(split));
    expect(W.activePane(W.focusToward(moved, "left"))).toBe(W.activePane(initial));
    const joined = W.moveToward(moved, "left");
    expect(joined.groups).toEqual(split.groups);
    expect(W.activePane(W.close(joined, "t1"))).toBe(W.activePane(initial));
    expect(W.close(initial, "t0")).toBe(initial);
  });

  it("closes relative to the addressed tab, preserving splits and surviving selection", () => {
    const middle = W.duplicate(split, split.active);
    const set = W.open(middle, document("last"));
    const right = W.closeGroup(set, middle.active, "right");
    expect(right.groups).toEqual(middle.groups);
    expect(right.active).toBe(middle.active);
    expect(W.closeGroup(W.select(set, split.active), middle.active, "right").active).toBe(
      split.active,
    );
    const only = W.closeGroup(set, middle.active, "others");
    expect(only.groups).toEqual([W.activeGroup(middle)]);
    expect(only.active).toBe(middle.active);
    expect(W.closeGroup(only, only.active, "others")).toBe(only);
    expect(W.closeGroup(set, set.active, "right")).toBe(set);
    expect(W.closeGroup(set, "missing", "others")).toBe(set);
  });

  it("keeps pins together across reordering and bulk closes without stealing selection", () => {
    const middle = W.open(split, document("middle"));
    const set = W.open(middle, document("last"));
    const pinned = W.setPinned(W.setPinned(set, middle.active, true), split.active, true);
    expect(pinned.active).toBe(set.active);
    expect(pinned.groups.map((g) => g.id)).toEqual([middle.active, split.active, set.active]);
    expect(W.placeGroup(pinned, set.active, { beside: middle.active, after: false })).toEqual(
      pinned,
    );
    const swapped = W.placeGroup(pinned, middle.active, { beside: set.active, after: true });
    expect(swapped.groups.map((g) => g.id)).toEqual([split.active, middle.active, set.active]);
    expect(W.closeGroup(swapped, set.active, "others")).toBe(swapped);
    const kept = W.closeGroup(swapped, split.active, "right");
    expect(kept.groups).toEqual(swapped.groups.slice(0, 2));
    expect(kept.active).toBe(split.active);
    expect(W.activePane(kept)).toBe(W.activePane(split));
    const unpinned = W.setPinned(kept, split.active, false);
    expect(unpinned.groups.map((g) => g.id)).toEqual([middle.active, split.active]);
    expect(W.closeGroup(unpinned, middle.active, "others").groups).toEqual([kept.groups[1]]);
  });

  it("keeps a split pinned on transfer and restore, but leaves new tabs unpinned", () => {
    const group = W.activeGroup(W.setPinned(split, split.active, true));
    const moved = W.copyGroup(initial, group);
    expect(moved.groups[0].pinned).toBe(true);
    const saved = W.snapshot(moved, (pane) => pane.title);
    const restored = W.restore(initial, saved, read);
    expect(W.activeGroup(restored).pinned).toBe(true);
    expect(W.activeGroup(W.duplicate(restored, restored.active)).pinned).toBeFalsy();
    const singles = W.unsplit(restored, restored.active);
    expect(singles.groups.filter((g) => g.pinned).map(W.focusedOf)).toEqual([
      W.activePane(restored),
    ]);
    const closed = W.closeGroup(moved, moved.active);
    const reopened = W.reopenGroup(closed, { group: moved.groups[0], order: [] });
    expect(reopened).toEqual(moved);
  });

  it("keeps a collection together through drops, pinning and detaching a pane", () => {
    const middle = W.open(split, document("middle"));
    const set = W.open(middle, document("last"));
    const first = W.setCollection(set, split.active, " Drafts ");
    const joined = W.setCollection(first, set.active, "Drafts");
    expect(joined.groups.map((group) => group.id)).toEqual([
      split.active,
      set.active,
      middle.active,
    ]);
    const folded = W.updateCollection(joined, "Drafts", { name: "Review", collapsed: true });
    const dropped = W.placeGroup(folded, middle.active, { beside: set.active, after: false });
    expect(dropped.groups.map((group) => group.id)).toEqual([
      split.active,
      middle.active,
      set.active,
    ]);
    const singles = W.unsplit(dropped, split.active);
    expect(singles.groups).toHaveLength(4);
    for (const group of singles.groups) {
      expect(group.collection).toEqual({ name: "Review", collapsed: true });
    }
    const pinned = W.setPinned(singles, middle.active, true);
    expect(pinned.groups[0].collection).toBeUndefined();
    expect(W.setCollection(pinned, middle.active, "Review")).toBe(pinned);
    const outside = W.placeGroup(pinned, set.active, { beside: null, after: true });
    expect(W.activeGroup(outside).collection).toBeUndefined();
    expect(W.activePane(outside)).toBe(W.activePane(set));
  });

  it("moves a folded run past a neighboring run without joining it or crossing pins", () => {
    const second = W.open(split, document("second"));
    const pair = W.setCollection(
      W.setCollection(second, split.active, "Work"),
      second.active,
      "Work",
    );
    const folded = W.updateCollection(pair, "Work", {
      name: "Work",
      collapsed: true,
      color: "sky",
    });
    const third = W.open(folded, document("third"));
    const fourth = W.open(third, document("fourth"));
    const other = W.setCollection(
      W.setCollection(fourth, third.active, "Read"),
      fourth.active,
      "Read",
    );
    const pin = W.open(other, document("pin"));
    const set = W.select(W.setPinned(pin, pin.active, true), split.active);
    const moved = W.placeCollection(set, "Work", { beside: third.active, after: true });
    expect(moved.groups).toEqual([set.groups[0], ...set.groups.slice(3), ...folded.groups]);
    expect(W.activePane(moved)).toBe(W.activePane(split));
    expect(W.placeCollection(moved, "Work", { beside: second.active, after: false })).toBe(moved);
    expect(W.placeCollection(moved, "Work", { beside: fourth.active, after: false })).toEqual(set);
    expect(W.placeCollection(moved, "Work", { beside: pin.active, after: false })).toEqual(set);
  });

  it("uses the destination group's color and fold state on transfer and reopen", () => {
    const foreign = W.activeGroup(W.setCollection(split, split.active, "Review", "sky"));
    expect(W.activeGroup(W.copyGroup(initial, foreign)).collection?.color).toBe("sky");
    const created = W.setCollection(initial, initial.active, "Review");
    const collection = { name: "Review", collapsed: true, color: "sage" } as const;
    const target = W.open(W.updateCollection(created, "Review", collection), document("outside"));
    const copied = W.copyGroup(target, foreign);
    expect(copied.groups.map((g) => g.collection)).toEqual([collection, collection, undefined]);
    const restored = W.restore(
      initial,
      W.snapshot(copied, (pane) => pane.title),
      read,
    );
    expect(W.activeGroup(restored).collection).toEqual(collection);
    const removed = W.closeGroup(copied, copied.active);
    const changed = { name: "Review", collapsed: false, color: "coral" } as const;
    const expanded = W.updateCollection(removed, "Review", changed);
    const reopened = W.reopenGroup(expanded, { group: W.activeGroup(copied), order: [] });
    expect(W.activeGroup(reopened).collection).toEqual(changed);
    expect(
      W.updateCollection(reopened, "Review", undefined).groups.map((g) => g.collection),
    ).toEqual([undefined, undefined, undefined]);
  });

  it("reopens bulk-closed tabs out of order without losing split state or replacing live tabs", () => {
    const named = W.rename(
      W.resize(split, "g0", { axis: "column", column: 0, index: 0 }, 0.3),
      "g0",
      "Work",
    );
    const middle = W.open(named, document("middle"));
    const set = W.open(middle, document("last"));
    const order = set.groups.map((g) => g.id);
    const closed = W.closeGroup(set, set.active, "others");
    const live = W.open(closed, document("new"));
    const saved = { group: W.activeGroup(named), order };
    expect(W.reopenGroup(live, saved, { ...W.defaults, maxPanes: 3 })).toBe(live);
    const restored = W.reopenGroup(live, saved, { ...W.defaults, maxPanes: 4 });
    expect(W.activePane(restored)).toEqual(W.activePane(named));
    expect(W.reopenGroup(restored, saved)).toBe(restored);
    const all = W.reopenGroup(restored, { group: W.activeGroup(middle), order });
    expect(all.groups).toEqual([...set.groups, W.activeGroup(live)]);
    expect(all.next).toBe(live.next);
  });

  it("rejects over-capacity operations atomically, accounting for transposed axes", () => {
    const limits = { ...W.defaults, maxRows: 1, maxColumns: 3, maxPanes: 3 };
    expect(W.dockNew(split, document("third"), "t0", "top", true, limits)).toBe(split);
    expect(W.duplicate(split, "g0", limits)).toBe(split);
    const full = W.open(split, document("third"), false, limits);
    expect(W.open(full, document("fourth"), true, limits)).toBe(full);
    expect(W.dock(full, "t2", "t0", "bottom", false, limits)).toBe(full);
    expect(W.dock(split, "t1", "t1", "left")).toBe(split);
  });

  it("restores positional snapshots with or without a retained pane", () => {
    const rows = W.dockNew(split, document("third"), "t0", "top", true);
    const saved = W.snapshot(rows, (pane) => pane.title);
    expect(Schema.is(W.snapshotSchema(Schema.String))(saved)).toBe(true);
    expect(saved.groups[0].rowsFirst).toBe(true);
    const restored = W.restore(initial, saved, read);
    expect(W.snapshot(restored, (pane) => pane.title)).toEqual(saved);
    const loaded = W.initial(document("third"));
    const merged = W.restore(
      loaded,
      saved,
      read,
      { ...W.defaults, maxPanes: 2 },
      (a, b) => a.title === b.title,
    );
    expect(W.paneCount(merged)).toBe(2);
    expect(W.activePane(merged)).toEqual(W.activePane(loaded));
    expect(merged.active).toBe(loaded.active);
    expect(W.restore(initial, saved, () => undefined)).toBe(initial);
  });
});
