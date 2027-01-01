import * as Workspace from "@jfalava/ui-effect-ui/workspace";
import { Array as Arr, Effect, Option, Schema } from "effect";

import { sectionOf, sectionOfAddress } from "./sections.ts";

/** A pane shows one section by its id, or the Overview for `null`. */
const SitePane = Schema.Struct({ id: Schema.String, section: Schema.NullOr(Schema.String) });
export type SitePane = typeof SitePane.Type;
export type Tabs = Workspace.Workspace<SitePane>;
export const { Workspace: TabsSchema, Group } = Workspace.schema(SitePane);
const Tabs: Schema.Codec<Tabs, typeof TabsSchema.Encoded> = TabsSchema;

// Closed tabs refer to their former neighbors by id, so save the allocator with both lists.
const Closed = Schema.Struct({
  group: Group,
  order: Schema.Array(Schema.String),
  batch: Schema.optional(
    Schema.Struct({
      rest: Schema.Array(Group),
      active: Schema.String,
      placeholder: Schema.optional(Schema.String),
    }),
  ),
});
export const closedTabs = ({ group, batch }: typeof Closed.Type) => [group, ...(batch?.rest ?? [])];
const Layout = Schema.Struct({
  set: Tabs,
  recent: Schema.Array(Closed),
});
type Layout = typeof Layout.Type;
export const StorageMode = Schema.Literals(["on", "off", "unavailable"]);
export const workspaceKey = "branding-workspace-v1";
const { maxPanes, maxColumns, maxRows } = Workspace.defaults;

const validLayout = Schema.makeFilter(({ set, recent }: Layout) => {
  if (
    set.next < 1 ||
    set.next >= Number.MAX_SAFE_INTEGER ||
    Workspace.paneCount(set) > maxPanes ||
    !set.groups.some((group) => group.id === set.active) ||
    recent.length > maxPanes
  ) {
    return false;
  }
  // A collection has one disclosure in the strip, even when all its tabs are hidden.
  const collections = new Set<string>();
  for (const [index, { collection }] of set.groups.entries()) {
    if (collection) {
      const previous = set.groups[index - 1]?.collection;
      if (
        collections.has(collection.name) &&
        (previous?.name !== collection.name ||
          previous.collapsed !== collection.collapsed ||
          previous.color !== collection.color)
      ) {
        return false;
      }
      collections.add(collection.name);
    }
  }
  const ids = new Set<string>();
  const claim = (id: string, prefix: string) => {
    if (
      !id.startsWith(prefix) ||
      !/^\d+$/u.test(id.slice(1)) ||
      Number(id.slice(1)) >= set.next ||
      ids.has(id)
    ) {
      return false;
    }
    ids.add(id);
    return true;
  };
  for (const entry of recent) {
    if (!entry.batch) {
      continue;
    }
    const members = closedTabs(entry);
    const { collection } = entry.group;
    if (
      !collection ||
      !members.some((g) => g.id === entry.batch?.active) ||
      members.flatMap(Workspace.panesOf).length > maxPanes ||
      members.some(
        (g) =>
          g.collection?.name !== collection.name ||
          g.collection.collapsed !== collection.collapsed ||
          g.collection.color !== collection.color,
      )
    ) {
      return false;
    }
  }
  return [...set.groups, ...recent.flatMap(closedTabs)].every((group) => {
    const panes = Workspace.panesOf(group);
    return (
      claim(group.id, "g") &&
      (!group.collection ||
        (!group.pinned && Workspace.cleanName(group.collection.name) === group.collection.name)) &&
      group.columns.length <= (group.rowsFirst ? maxRows : maxColumns) &&
      group.columns.every((column) => column.length <= (group.rowsFirst ? maxColumns : maxRows)) &&
      panes.some((pane) => pane.id === group.focus) &&
      panes.every(
        ({ id, section }) => claim(id, "t") && (section === null || sectionOf(section) !== null),
      )
    );
  });
});

const Named = Schema.Struct({ name: Schema.String, ...Layout.fields });
type Named = typeof Named.Type;
export const Workspaces = Schema.Struct({ ...Named.fields, others: Schema.Array(Named) });
export type Workspaces = typeof Workspaces.Type;

// The active layout stays at the top level. A single saved layout becomes Branding.
const savedWorkspaces = Schema.fromJsonString(
  Schema.Struct({
    ...Layout.fields,
    name: Schema.String.pipe(Schema.withDecodingDefaultKey(Effect.succeed("Branding"))),
    others: Schema.Array(Named.check(validLayout)).pipe(
      Schema.withDecodingDefaultKey(Effect.succeed([])),
    ),
  }).check(
    validLayout,
    Schema.makeFilter(({ name, others }) => {
      const names = [name, ...others.map((entry) => entry.name)];
      return (
        names.every((n) => Workspace.cleanName(n) === n) &&
        new Set(names.map((n) => n.toLowerCase())).size === names.length
      );
    }),
  ),
);
export const decodeWorkspaces = Schema.decodeOption(savedWorkspaces);

export const inRecentOrder = ({
  name,
  set,
  recent,
  others,
}: Workspaces): readonly [Named, ...Named[]] => [{ name, set, recent }, ...others];

export const paneOf =
  (section: string | null) =>
  (id: string): SitePane => ({ id, section });

export const Transfer = Schema.Struct({
  group: Schema.String,
  whole: Schema.optional(Schema.Boolean),
});
export const tabsToMove = (set: Tabs, { group, whole }: typeof Transfer.Type) => {
  const tab = set.groups.find((g) => g.id === group);
  return whole && tab?.collection
    ? set.groups.filter((g) => g.collection?.name === tab.collection?.name)
    : tab && !whole
      ? [tab]
      : [];
};

/** A move is one saved change to both layouts, never a close followed by a reopen. */
export const moveTabs = (
  spaces: Workspaces,
  transfer: typeof Transfer.Type,
  name: string,
): Workspaces => {
  const [source, ...others] = inRecentOrder(spaces);
  const groups = tabsToMove(source.set, transfer);
  if (!Arr.isReadonlyArrayNonEmpty(groups)) {
    return spaces;
  }
  const target = others.find((entry) => entry.name === name);
  const selected = groups.find((g) => g.id === source.set.active) ?? groups[0];
  let set: Tabs = { groups, active: selected.id, next: source.set.next };
  if (target) {
    set = target.set;
    let active = set.active;
    for (const group of groups) {
      const next = Workspace.copyGroup(set, group);
      if (next === set) {
        return spaces;
      }
      if (group === selected) {
        active = next.active;
      }
      set = next;
    }
    set = Workspace.select(set, active);
  }
  return {
    name,
    set,
    recent: target?.recent ?? [],
    others: [
      { ...source, set: removeTabs(source.set, groups) },
      ...others.filter((entry) => entry !== target),
    ],
  };
};

const removeTabs = (set: Tabs, groups: readonly Workspace.Group<SitePane>[]) => {
  let remaining = set;
  for (const group of groups) {
    if (remaining.groups.length === 1) {
      remaining = Workspace.open(remaining, paneOf(null));
    }
    remaining = Workspace.closeGroup(remaining, group.id);
  }
  return remaining;
};

export const closeCollection = ({ set, recent }: Layout, name: string): Layout => {
  const members = set.groups.filter((g) => g.collection?.name === name);
  const [group, ...rest] = members;
  if (!group) {
    return { set, recent };
  }
  const next = removeTabs(set, members);
  const entry = {
    group,
    order: set.groups.map((g) => g.id),
    batch: {
      rest,
      active: members.find((g) => g.id === set.active)?.id ?? group.id,
      placeholder: members.length === set.groups.length ? next.active : undefined,
    },
  };
  return { set: next, recent: [entry, ...recent].slice(0, maxPanes) };
};

// An untouched Overview left by closing the last group costs no slot, even at the pane limit.
const replacesOverview = (set: Tabs, entry: typeof Closed.Type) => {
  const [only] = set.groups;
  return (
    set.groups.length === 1 &&
    entry.batch?.placeholder === only.id &&
    !only.name &&
    !only.pinned &&
    !only.collection &&
    !Workspace.isSplit(only) &&
    only.columns[0][0].section === null
  );
};

export const panesNeeded = (set: Tabs, entry: typeof Closed.Type) =>
  closedTabs(entry).flatMap(Workspace.panesOf).length - Number(replacesOverview(set, entry));

export const reopenClosed = (set: Tabs, entry: typeof Closed.Type): Tabs => {
  if (!entry.batch) {
    return Workspace.reopenGroup(set, entry);
  }
  if (replacesOverview(set, entry)) {
    return { ...set, groups: [entry.group, ...entry.batch.rest], active: entry.batch.active };
  }
  let next = set;
  for (const group of closedTabs(entry)) {
    const restored = Workspace.reopenGroup(next, { group, order: entry.order });
    if (restored === next) {
      return set;
    }
    next = restored;
  }
  return Workspace.select(next, entry.batch.active);
};

export const afterClose = ({ set, recent }: Layout, next: Tabs): Layout => {
  const order = set.groups.map((entry) => entry.id);
  const closed = set.groups
    .filter((entry) => !next.groups.includes(entry))
    .sort((a, b) => Number(b.id === set.active) - Number(a.id === set.active))
    .map((entry) => ({ group: entry, order }));
  return { set: next, recent: [...closed, ...recent].slice(0, maxPanes) };
};

export const readWorkspace = (
  location: Location,
): Workspaces & { storage: typeof StorageMode.Type } => {
  const section = sectionOfAddress(location);
  const fresh = {
    name: "Branding",
    set: Workspace.initial(paneOf(section)),
    recent: [],
    others: [],
  };
  let text: string | null;
  try {
    text = localStorage.getItem(workspaceKey);
  } catch {
    return { ...fresh, storage: "unavailable" };
  }
  if (text === "off") {
    return { ...fresh, storage: "off" };
  }
  const saved = text && Option.getOrUndefined(decodeWorkspaces(text));
  if (!saved) {
    return { ...fresh, storage: "on" };
  }

  // Only the home addresses resume the last selection. A shared link wins over saved focus.
  const { set } = saved;
  if (
    (section === null && /^\/(?:night\/?)?$/u.test(location.pathname) && !location.hash) ||
    Workspace.activePane(set).section === section
  ) {
    return { ...saved, storage: "on" };
  }
  const match = set.groups.flatMap(Workspace.panesOf).find((pane) => pane.section === section);
  if (match) {
    return { ...saved, set: Workspace.focus(set, match.id), storage: "on" };
  }

  // At capacity keep the displaced tab recoverable instead of overwriting a pane in a split.
  const spare =
    set.groups.findLast((group) => !group.pinned && group.id !== set.active) ??
    set.groups.findLast((group) => !group.pinned) ??
    set.groups.findLast((group) => group.id !== set.active);
  const room =
    spare && Workspace.paneCount(set) === maxPanes
      ? afterClose(saved, Workspace.closeGroup(set, spare.id))
      : saved;
  return {
    ...saved,
    recent: room.recent,
    set: Workspace.open(room.set, paneOf(section)),
    storage: "on",
  };
};
