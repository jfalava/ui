import { Array as Arr, Option, Schema } from "effect";

import * as Workspace from "./workspace.ts";
import type { Divider, Place, Side, Sizes } from "./workspace.ts";

/**
 * A workspace whose panes are browser tabs, each with a route history of its own. Only the
 * focused tab in the active group owns the URL. Switching tabs replaces it, navigating pushes
 * it, and a browser pop moves the focused tab by the change in browser history index.
 */
export type Tab<R> = {
  readonly id: string;
  readonly locked?: boolean | undefined;
  readonly history: Arr.NonEmptyReadonlyArray<R>;
  readonly at: number;
};
export type Group<R> = Workspace.Group<Tab<R>>;
/** `index` is the browser history's index the set last followed. */
export type TabSet<R> = Workspace.Workspace<Tab<R>> & { readonly index: number };

/** The full state schema, for a Model that holds the tabs. */
export const schema = <S extends Schema.Top>(route: S) => {
  const Tab = Schema.Struct({
    id: Schema.String,
    locked: Schema.optional(Schema.Boolean),
    history: Schema.NonEmptyArray(route),
    at: Schema.Int,
  });
  const { Group, Workspace: Tabs } = Workspace.schema(Tab);
  return { Tab, Group, TabSet: Schema.Struct({ ...Tabs.fields, index: Schema.Int }) };
};

/** A saved tab names its routes by href, so a route that no longer resolves is only skipped. */
const SavedTab = Schema.Struct({
  history: Schema.NonEmptyArray(Schema.String),
  at: Schema.Int,
  locked: Schema.optional(Schema.Boolean),
});
export const SavedTabs = Workspace.snapshotSchema(SavedTab);
export type SavedTabs = typeof SavedTabs.Type;

const SavedTabsJson = Schema.fromJsonString(SavedTabs);
export const encodeSaved = Schema.encodeSync(SavedTabsJson);
export const decodeSaved = (text: string): Option.Option<SavedTabs> =>
  Schema.decodeOption(SavedTabsJson)(text);

export type Step<R> = {
  readonly set: TabSet<R>;
  readonly url: Option.Option<R>;
  /** The URL is a navigation in the focused tab, so it is pushed onto the browser history. */
  readonly push?: true;
  /** The tab limit refused a new tab. */
  readonly full?: true;
};

export type Navigation<R> = {
  readonly route: R;
  readonly action: "initial" | "push" | "replace" | "pop";
  readonly index: number;
};

export type TabHistoryConfig<R> = {
  readonly href: (route: R) => string;
  /** The route a saved href names, or none when the app has no such page. */
  readonly resolve: (href: string) => Option.Option<R>;
  /** What a new tab shows and the last tab goes back to. At most one lone tab shows it. */
  readonly home: R;
  readonly isHome: (route: R) => boolean;
};

const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));

export const canStep = (tab: Tab<unknown>, delta: -1 | 1): boolean =>
  delta === -1 ? tab.at > 0 : tab.at < tab.history.length - 1;

/** The tab operations for one app's routes. */
export const make = <R>({ href, resolve, home, isHome }: TabHistoryConfig<R>) => {
  type AppTab = Tab<R>;
  type Tabs = TabSet<R>;
  type Moved = Step<R>;

  const stay = (set: Tabs): Moved => ({ set, url: Option.none() });
  const go = (set: Tabs, route: R): Moved => ({ set, url: Option.some(route) });

  /**
   * The history entry at `index`. Moves clamp a tab's `at` into its history; an index outside
   * it anyway reads as the latest entry.
   */
  const entryAt = (history: Arr.NonEmptyReadonlyArray<R>, index: number): R =>
    history[index] ?? Arr.lastNonEmpty(history);

  const current = (tab: AppTab): R => entryAt(tab.history, tab.at);
  const same = (a: R, b: R) => href(a) === href(b);
  const showsHome = (tab: AppTab) => isHome(current(tab));
  const newTab =
    (route: R) =>
    (id: string): AppTab => ({ id, history: [route], at: 0 });

  /** Preserve identity on a refused drop, so the shell can report a full split. */
  const indexed = (set: Tabs, next: Workspace.Workspace<AppTab>): Tabs =>
    next === set ? set : { ...next, index: set.index };

  const withTab = (set: Tabs, id: string, update: (tab: AppTab) => AppTab): Tabs =>
    indexed(set, Workspace.updatePane(set, id, update));

  /** The groups of the lone tabs on Home. A Home page in a split view doesn't count. */
  const homeGroups = (set: Tabs): ReadonlyArray<Group<R>> =>
    set.groups.filter(
      (group) => !Workspace.isSplit(group) && showsHome(Workspace.focusedOf(group)),
    );

  /** Separating a split or loading an old workspace may leave more than one lone Home. */
  const oneHome = (set: Tabs): Tabs => {
    const homes = homeGroups(set);
    if (homes.length < 2) {
      return set;
    }
    const kept = homes.find((group) => group.id === set.active) ?? homes[0];
    const groups = set.groups.filter((group) => group === kept || !homes.includes(group));
    return Arr.isReadonlyArrayNonEmpty(groups) ? { ...set, groups } : set;
  };

  /** A lone tab going Home shows an existing Home instead, without changing its own history. */
  const homeInstead = (before: Tabs, after: Tabs): Group<R> | undefined => {
    const was = Workspace.activePane(before);
    const now = Workspace.activePane(after);
    if (
      was.id !== now.id ||
      showsHome(was) ||
      !showsHome(now) ||
      Workspace.isSplit(Workspace.activeGroup(after))
    ) {
      return undefined;
    }
    return homeGroups(before).find((group) => group.id !== before.active);
  };

  const settle = (before: Tabs, after: Workspace.Workspace<AppTab>): Moved => {
    const kept = oneHome(indexed(before, after));
    const route = current(Workspace.activePane(kept));
    return same(current(Workspace.activePane(before)), route) ? stay(kept) : go(kept, route);
  };

  const toggleLock = (set: Tabs, id: string): Tabs =>
    withTab(set, id, (tab) => ({ ...tab, locked: !tab.locked }));

  /** A tab navigates to `route`, dropping its forward entries, as a browser tab does. */
  const pushTo = (set: Tabs, tab: string, route: R): Tabs =>
    withTab(set, tab, (t) => ({
      ...t,
      history: Arr.append(t.history.slice(0, t.at + 1), route),
      at: t.at + 1,
    }));

  const initial = (route: R, index: number): Tabs => ({
    ...Workspace.initial(newTab(route)),
    index,
  });

  const select = (set: Tabs, group: string): Moved => settle(set, Workspace.select(set, group));
  const focus = (set: Tabs, tab: string): Moved => settle(set, Workspace.focus(set, tab));

  const open = (set: Tabs, route: R, activate: boolean): Moved => {
    const shown = isHome(route) ? homeGroups(set)[0] : undefined;
    if (shown !== undefined) {
      return activate ? select(set, shown.id) : stay(set);
    }
    const next = Workspace.open(set, newTab(route), activate);
    return next === set ? { ...stay(set), full: true } : settle(set, next);
  };

  /** Links, sidebar entries and palette picks all target the focused page, even in a split. */
  const show = (set: Tabs, route: R): Moved => {
    const tab = Workspace.activePane(set);
    if (same(current(tab), route)) {
      return stay(set);
    }
    if (tab.locked) {
      return open(set, route, true);
    }
    const shown = isHome(route) ? homeGroups(set)[0] : undefined;
    if (shown !== undefined) {
      return select(set, shown.id);
    }
    return { set: pushTo(set, tab.id, route), url: Option.some(route), push: true };
  };

  const followInTab = (set: Tabs, navigation: Navigation<R>): Moved => {
    const { route, action, index } = navigation;
    const tab = Workspace.activePane(set);
    const at = { ...set, index };
    switch (action) {
      case "initial":
        return stay(at);
      case "push": {
        // The browser already pushed this link. Only correct its URL if the tab limit blocked it.
        const next = show(at, route);
        return next.full ? { ...go(at, current(tab)), full: true } : stay(next.set);
      }
      case "replace":
        // The shell's own replaces land on the tab's entry already; anything else, such as a
        // page writing its search, rewrites the entry.
        return same(current(tab), route)
          ? stay(at)
          : stay(
              withTab(at, tab.id, (t) => ({
                ...t,
                history: Arr.map(t.history, (entry, i) => (i === t.at ? route : entry)),
              })),
            );
      default: {
        const target = clamp(tab.at + (index - set.index), tab.history.length - 1);
        const next = withTab(at, tab.id, (t) => ({ ...t, at: target }));
        const entry = entryAt(tab.history, target);
        return same(entry, route) ? stay(next) : go(next, entry);
      }
    }
  };

  /** Apply what the browser's history just did to the focused tab. */
  const follow = (set: Tabs, navigation: Navigation<R>): Moved => {
    const followed = followInTab(set, navigation);
    const shown = homeInstead(set, followed.set);
    if (shown === undefined) {
      return followed;
    }
    const next = { ...set, index: navigation.index, active: shown.id };
    const route = current(Workspace.focusedOf(shown));
    return same(navigation.route, route) ? stay(next) : go(next, route);
  };

  /** The in-app Back and Forward move the focused tab without touching browser history. */
  const step = (set: Tabs, delta: -1 | 1): Moved => {
    const tab = Workspace.activePane(set);
    const target = clamp(tab.at + delta, tab.history.length - 1);
    const moved = withTab(set, tab.id, (t) => ({ ...t, at: target }));
    const shown = homeInstead(set, moved);
    return settle(set, shown === undefined ? moved : { ...set, active: shown.id });
  };

  /** Copies keep navigation history, but start unlocked. */
  const duplicate = (set: Tabs, id: string): Moved => {
    if (homeGroups(set).some((group) => group.id === id)) {
      return stay(set);
    }
    return settle(
      set,
      Workspace.duplicate(set, id, Workspace.defaults, (tab) => ({
        id: tab.id,
        history: tab.history,
        at: tab.at,
      })),
    );
  };

  const rename = (set: Tabs, id: string, name: string): Tabs =>
    indexed(set, Workspace.rename(set, id, name));

  /** Closing the last tab or group resets the focused tab to Home without its name or lock. */
  const reset = (set: Tabs): Moved =>
    settle(set, {
      ...set,
      groups: [Workspace.single(set.active, newTab(home)(Workspace.activePane(set).id))],
    });

  const close = (set: Tabs, tab: string): Moved =>
    Workspace.paneCount(set) === 1 && Workspace.activePane(set).id === tab
      ? reset(set)
      : settle(set, Workspace.close(set, tab));

  const closeGroup = (set: Tabs, group: string): Moved =>
    set.groups.length === 1 && set.active === group
      ? reset(set)
      : settle(set, Workspace.closeGroup(set, group));

  const placeGroup = (set: Tabs, id: string, place: Place): Tabs =>
    indexed(set, Workspace.placeGroup(set, id, place));

  /** Bypass `open`: a Home page in a split doesn't count as a second lone Home. */
  const dockRoute = (set: Tabs, route: R, target: string, side: Side, span?: boolean): Moved =>
    settle(set, Workspace.dockNew(set, newTab(route), target, side, span));

  const dock = (set: Tabs, tab: string, target: string, side: Side, span?: boolean): Moved =>
    // On its own page the dragged tab stays, with Home on the opposite side.
    tab === target
      ? dockRoute(set, home, target, Workspace.opposite[side], span)
      : settle(set, Workspace.dock(set, tab, target, side, span));

  const canDock = (set: Tabs, tab: string, target: string, side: Side): boolean =>
    dock(set, tab, target, side).set !== set;

  const openAt = (set: Tabs, route: R, place: Place): Moved => {
    const opened = open(set, route, true);
    if (opened.set.next === set.next) {
      return opened;
    }
    return settle(set, placeGroup(opened.set, opened.set.active, place));
  };

  const separate = (set: Tabs, tab: string, place?: Place): Moved =>
    settle(set, Workspace.separate(set, tab, place));
  const unsplit = (set: Tabs, id: string): Moved => settle(set, Workspace.unsplit(set, id));
  const focusToward = (set: Tabs, side: Side): Moved =>
    settle(set, Workspace.focusToward(set, side));
  const moveToward = (set: Tabs, side: Side): Moved => {
    const moved = Workspace.moveToward<AppTab>(set, side);
    if (moved.groups.length <= set.groups.length) {
      return settle(set, moved);
    }
    // Resolve duplicate Homes while the source group is still selected. The detached pane
    // can take focus only if it survived, just as when dragging it back to the strip.
    const detached = oneHome({ ...moved, active: set.active, index: set.index });
    return settle(set, Workspace.focus(detached, Workspace.activePane(set).id));
  };
  const resize = (set: Tabs, id: string, divider: Divider, share: number, measured?: Sizes): Tabs =>
    indexed(set, Workspace.resize(set, id, divider, share, measured));

  const save = (set: Tabs): SavedTabs =>
    Workspace.snapshot(set, (tab: AppTab) => ({
      history: Arr.map(tab.history, href),
      at: tab.at,
      locked: tab.locked,
    }));

  const readTab = (entry: typeof SavedTab.Type, id: string): AppTab | undefined => {
    const history = entry.history.flatMap((saved) => Option.toArray(resolve(saved)));
    return Arr.isReadonlyArrayNonEmpty(history)
      ? { id, history, at: clamp(entry.at, history.length - 1), locked: entry.locked }
      : undefined;
  };

  /** Keep the loaded tab and group ids for hydration. A single unlocked tab continues its history. */
  const restore = (set: Tabs, saved: SavedTabs): Tabs => {
    const loaded = Workspace.activePane(set);
    const [only, ...others] = saved.groups.flatMap((group) => group.columns.flat());
    if (only !== undefined && others.length === 0 && !only.locked) {
      const prior = readTab(only, loaded.id);
      const route = current(loaded);
      let tab = loaded;
      if (prior) {
        const { history, at } = prior;
        tab = same(current(prior), route)
          ? { id: loaded.id, history, at }
          : { id: loaded.id, history: Arr.append(history.slice(0, at + 1), route), at: at + 1 };
      }
      const name = Workspace.cleanName(saved.groups[0].name);
      return {
        ...set,
        groups: [
          {
            ...Workspace.single(set.active, tab),
            name,
            pinned: saved.groups[0].pinned,
            collection: saved.groups[0].collection,
          },
        ],
      };
    }
    const restored = Workspace.restore(set, saved, readTab, Workspace.defaults, (a, b) =>
      same(current(a), current(b)),
    );
    return oneHome(indexed(set, restored));
  };

  return {
    canDock,
    close,
    closeGroup,
    current,
    dock,
    dockRoute,
    duplicate,
    focus,
    focusToward,
    follow,
    initial,
    moveToward,
    open,
    openAt,
    placeGroup,
    rename,
    resize,
    restore,
    save,
    select,
    separate,
    show,
    step,
    toggleLock,
    unsplit,
  };
};
