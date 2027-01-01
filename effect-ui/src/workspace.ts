import { Array as Arr, Order, Schema } from "effect";

/** Panes are plain records. The workspace owns the id, the app owns every other field. */
export type Pane = { readonly id: string };
export const Side = Schema.Literals(["left", "right", "top", "bottom"]);
export type Side = typeof Side.Type;
/** A drop on empty strip space goes to the end, outside any collection. */
export type Place = { readonly beside: string | null; readonly after: boolean };
export const Divider = Schema.Struct({
  axis: Schema.Literals(["column", "row"]),
  column: Schema.Int,
  index: Schema.Int,
});
export type Divider = typeof Divider.Type;

export const Sizes = Schema.Struct({
  columns: Schema.Array(Schema.Finite),
  rows: Schema.Array(Schema.Array(Schema.Finite)),
});
export type Sizes = typeof Sizes.Type;

const layout = <S extends Schema.Top>(pane: S) => ({
  // In rows-first layouts the outer array holds rows and the inner arrays hold columns.
  rowsFirst: Schema.optional(Schema.Boolean),
  columns: Schema.NonEmptyArray(Schema.NonEmptyArray(pane)),
});
// A Group is one strip tab (possibly split). A collection joins several tabs by name.
export const CollectionColor = Schema.Literals(["plum", "sky", "sage", "amber", "coral", "slate"]);
export type CollectionColor = typeof CollectionColor.Type;
export const Collection = Schema.Struct({
  name: Schema.String,
  collapsed: Schema.Boolean,
  color: Schema.optional(CollectionColor),
});
export type Collection = typeof Collection.Type;
const metadata = {
  sizes: Schema.optional(Sizes),
  name: Schema.optional(Schema.String),
  pinned: Schema.optional(Schema.Boolean),
  collection: Schema.optional(Collection),
};

/** The full state schema includes ids and the allocation counter. */
export const schema = <S extends Schema.Schema<Pane>>(pane: S) => {
  const Group = Schema.Struct({
    id: Schema.String,
    ...layout(pane),
    focus: Schema.String,
    ...metadata,
  });
  const Workspace = Schema.Struct({
    groups: Schema.NonEmptyArray(Group),
    active: Schema.String,
    next: Schema.Int,
  });
  return { Group, Workspace };
};

/** Portable snapshots identify focus and selection by position, independent of runtime ids. */
export const snapshotSchema = <S extends Schema.Top>(entry: S) =>
  Schema.Struct({
    groups: Schema.NonEmptyArray(
      Schema.Struct({
        ...layout(entry),
        focus: Schema.Struct({ column: Schema.Int, row: Schema.Int }),
        ...metadata,
      }),
    ),
    active: Schema.Int,
  });

type Columns<T> = Arr.NonEmptyReadonlyArray<Arr.NonEmptyReadonlyArray<T>>;
type Layout<T> = {
  readonly columns: Columns<T>;
  readonly rowsFirst?: boolean | undefined;
  readonly sizes?: Sizes | undefined;
  readonly name?: string | undefined;
  readonly pinned?: boolean | undefined;
  readonly collection?: Collection | undefined;
};
export type Group<T extends Pane = Pane> = Layout<T> & {
  readonly id: string;
  readonly focus: string;
};
export type Workspace<T extends Pane = Pane> = {
  readonly groups: Arr.NonEmptyReadonlyArray<Group<T>>;
  readonly active: string;
  readonly next: number;
};
export type Snapshot<A> = {
  readonly groups: Arr.NonEmptyReadonlyArray<
    Layout<A> & { readonly focus: { readonly column: number; readonly row: number } }
  >;
  readonly active: number;
};

export type Limits = {
  readonly maxColumns: number;
  readonly maxRows: number;
  readonly maxPanes: number;
  readonly maxName: number;
};
export const defaults: Limits = { maxColumns: 4, maxRows: 4, maxPanes: 24, maxName: 60 };

export const panesOf = <T extends Pane>(group: Group<T>): ReadonlyArray<T> => group.columns.flat();
export const isSplit = (group: Group): boolean =>
  group.columns.length > 1 || group.columns[0].length > 1;
export const focusedOf = <T extends Pane>(group: Group<T>): T =>
  panesOf(group).find((pane) => pane.id === group.focus) ?? group.columns[0][0];
export const activeGroup = <T extends Pane>(set: Workspace<T>): Group<T> =>
  set.groups.find((group) => group.id === set.active) ?? set.groups[0];
export const activePane = <T extends Pane>(set: Workspace<T>): T => focusedOf(activeGroup(set));
export const groupOf = <T extends Pane>(set: Workspace<T>, id: string): Group<T> | undefined =>
  set.groups.find((group) => panesOf(group).some((pane) => pane.id === id));
export const paneCount = (set: Workspace): number =>
  set.groups.reduce((count, group) => count + panesOf(group).length, 0);

const positionIn = (group: Group, id: string) => {
  for (const [column, panes] of group.columns.entries()) {
    const row = panes.findIndex((pane) => pane.id === id);
    if (row !== -1) {
      return { column, row };
    }
  }
  return undefined;
};

const replace = <T extends Pane>(set: Workspace<T>, updated: Group<T>): Workspace<T> => ({
  ...set,
  groups: Arr.map(set.groups, (group) => (group.id === updated.id ? updated : group)),
});

export const updatePane = <T extends Pane>(
  set: Workspace<T>,
  id: string,
  update: (pane: T) => T,
): Workspace<T> => {
  const group = groupOf(set, id);
  if (!group) {
    return set;
  }
  return replace(set, {
    ...group,
    columns: Arr.map(group.columns, (column) =>
      Arr.map(column, (pane) => (pane.id === id ? { ...update(pane), id } : pane)),
    ),
  });
};

const insertAt = <A>(items: ReadonlyArray<A>, index: number, item: A): Arr.NonEmptyArray<A> =>
  Arr.appendAll(Arr.append(items.slice(0, index), item), items.slice(index));

// Keep pins first and each named run together, without changing order inside a run.
const stripOrder = <T extends Pane>(groups: Workspace<T>["groups"]) => {
  const starts = new Map<string | Group, number>();
  for (const [i, group] of groups.entries()) {
    const key = group.collection?.name ?? group;
    if (!starts.has(key)) {
      starts.set(key, i);
    }
  }
  return Arr.sortWith(
    groups,
    (group: Group) => (group.pinned ? -1 : (starts.get(group.collection?.name ?? group) ?? 0)),
    Order.Number,
  );
};

// A transferred or reopened tab adopts the destination's color and fold state.
const insertGroup = <T extends Pane>(
  groups: ReadonlyArray<Group<T>>,
  at: number,
  group: Group<T>,
) => {
  const name = group.collection?.name;
  if (name) {
    const first = groups.findIndex((g) => g.collection?.name === name);
    if (first !== -1) {
      const end = groups.findLastIndex((g) => g.collection?.name === name) + 1;
      return insertAt(groups, Math.max(first, Math.min(at, end)), {
        ...group,
        collection: groups[first]?.collection,
      });
    }
  }
  return stripOrder(insertAt(groups, at, group));
};

export const setPinned = <T extends Pane>(
  set: Workspace<T>,
  id: string,
  pinned: boolean,
): Workspace<T> => {
  const group = set.groups.find((g) => g.id === id);
  if (!group || Boolean(group.pinned) === pinned) {
    return set;
  }
  const next = replace(set, { ...group, pinned, collection: undefined });
  return { ...next, groups: stripOrder(next.groups) };
};

export const single = <T extends Pane>(id: string, pane: T): Group<T> => ({
  id,
  columns: [[pane]],
  focus: pane.id,
});
export const initial = <T extends Pane>(make: (id: string) => T): Workspace<T> => ({
  groups: [single("g0", make("t0"))],
  active: "g0",
  next: 1,
});

export const select = <T extends Pane>(set: Workspace<T>, id: string): Workspace<T> =>
  set.groups.some((g) => g.id === id) ? { ...set, active: id } : set;

export const focus = <T extends Pane>(set: Workspace<T>, id: string): Workspace<T> => {
  const group = groupOf(set, id);
  return group ? replace({ ...set, active: group.id }, { ...group, focus: id }) : set;
};

/** Insert after the active group. A rejected operation returns the input unchanged. */
export const open = <T extends Pane>(
  set: Workspace<T>,
  make: (id: string) => T,
  activate = true,
  limits = defaults,
): Workspace<T> => {
  if (paneCount(set) >= limits.maxPanes) {
    return set;
  }
  const group = single(`g${set.next}`, make(`t${set.next}`));
  const after = set.groups.findIndex((g) => g.id === set.active) + 1;
  return {
    ...set,
    groups: insertGroup(set.groups, after, group),
    active: activate ? group.id : set.active,
    next: set.next + 1,
  };
};

export const duplicate = <T extends Pane>(
  set: Workspace<T>,
  id: string,
  limits = defaults,
  copyPane: (pane: T) => T = (pane) => pane,
): Workspace<T> => {
  const group = set.groups.find((g) => g.id === id);
  return group ? copyGroup(set, { ...group, pinned: undefined }, id, limits, copyPane) : set;
};

/** Copy a complete tab from any workspace, allocating all IDs in the destination. */
export const copyGroup = <T extends Pane>(
  set: Workspace<T>,
  group: Group<T>,
  after = set.active,
  limits = defaults,
  copyPane: (pane: T) => T = (pane) => pane,
): Workspace<T> => {
  const index = set.groups.findIndex((g) => g.id === after);
  if (
    index === -1 ||
    paneCount(set) + panesOf(group).length > limits.maxPanes ||
    group.columns.length > (group.rowsFirst ? limits.maxRows : limits.maxColumns) ||
    group.columns.some(
      (band) => band.length > (group.rowsFirst ? limits.maxColumns : limits.maxRows),
    )
  ) {
    return set;
  }
  let next = set.next;
  let focused = "";
  const columns = Arr.map(group.columns, (column) =>
    Arr.map(column, (pane) => {
      const copy = { ...copyPane(pane), id: `t${next++}` };
      if (group.focus === pane.id) {
        focused = copy.id;
      }
      return copy;
    }),
  );
  const copy = { ...group, columns, id: `g${next}`, focus: focused };
  return {
    ...set,
    groups: insertGroup(set.groups, index + 1, copy),
    active: copy.id,
    next: next + 1,
  };
};

export const cleanName = (name: string | undefined, limits = defaults): string | undefined =>
  Array.from(name?.trim() ?? "")
    .slice(0, limits.maxName)
    .join("")
    .trim() || undefined;

/** Join an existing run at its end, start a new run in place, or leave it. */
export const setCollection = <T extends Pane>(
  set: Workspace<T>,
  id: string,
  name: string | undefined,
  color?: CollectionColor,
): Workspace<T> => {
  const index = set.groups.findIndex((g) => g.id === id);
  const tab = set.groups[index];
  const clean = cleanName(name);
  if (!tab || tab.pinned || tab.collection?.name === clean) {
    return set;
  }
  const rest = set.groups.filter((g) => g !== tab);
  const last = clean ? rest.findLastIndex((g) => g.collection?.name === clean) : -1;
  const collection = clean ? { name: clean, collapsed: false, color } : undefined;
  return { ...set, groups: insertGroup(rest, last < 0 ? index : last + 1, { ...tab, collection }) };
};

export const updateCollection = <T extends Pane>(
  set: Workspace<T>,
  name: string,
  collection: Collection | undefined,
): Workspace<T> => {
  if (
    collection &&
    (cleanName(collection.name) !== collection.name ||
      (name !== collection.name && set.groups.some((g) => g.collection?.name === collection.name)))
  ) {
    return set;
  }
  return {
    ...set,
    groups: Arr.map(set.groups, (tab) =>
      tab.collection?.name === name ? { ...tab, collection } : tab,
    ),
  };
};

export const rename = <T extends Pane>(
  set: Workspace<T>,
  id: string,
  name: string,
  limits = defaults,
): Workspace<T> => {
  const group = set.groups.find((g) => g.id === id);
  const clean = cleanName(name, limits);
  return !group || group.name === clean ? set : replace(set, { ...group, name: clean });
};

/** Close whole groups in strip order. Keep the active group when it survives. */
export const closeGroup = <T extends Pane>(
  set: Workspace<T>,
  id: string,
  scope: "single" | "others" | "right" = "single",
): Workspace<T> => {
  const index = set.groups.findIndex((g) => g.id === id);
  if (index === -1) {
    return set;
  }
  const groups = set.groups.filter((group, i) =>
    scope === "single"
      ? i !== index
      : group.pinned || (scope === "others" ? i === index : i <= index),
  );
  if (!Arr.isReadonlyArrayNonEmpty(groups) || groups.length === set.groups.length) {
    return set;
  }
  const neighbor = groups[index] ?? Arr.lastNonEmpty(groups);
  return {
    ...set,
    groups,
    active: groups.some((g) => g.id === set.active)
      ? set.active
      : scope === "single"
        ? neighbor.id
        : id,
  };
};

/** Reopen a group from this workspace. Its former neighbors may themselves have been closed. */
export const reopenGroup = <T extends Pane>(
  set: Workspace<T>,
  { group, order }: { readonly group: Group<T>; readonly order: ReadonlyArray<string> },
  limits = defaults,
): Workspace<T> => {
  const panes = panesOf(group);
  if (
    paneCount(set) + panes.length > limits.maxPanes ||
    set.groups.some((g) => g.id === group.id) ||
    panes.some(({ id }) => groupOf(set, id))
  ) {
    return set;
  }
  // Use the original strip order so a bulk close can be undone in any order.
  const index = order.indexOf(group.id);
  const positions = new Map(set.groups.map((g, i) => [g.id, i]));
  const slots = order.map((id) => positions.get(id));
  const right = slots.slice(index + 1).find((slot) => slot !== undefined);
  const left = slots.slice(0, index).findLast((slot) => slot !== undefined);
  const at = right ?? (left === undefined ? set.groups.length : left + 1);
  return { ...set, groups: insertGroup(set.groups, at, group), active: group.id };
};

/** Focus follows the slot, falling back to the previous pane at an edge. */
export const close = <T extends Pane>(set: Workspace<T>, id: string): Workspace<T> => {
  const group = groupOf(set, id);
  if (!group) {
    return set;
  }
  const columns = group.columns.flatMap((column) => {
    const kept = column.filter((pane) => pane.id !== id);
    return Arr.isReadonlyArrayNonEmpty(kept) ? [kept] : [];
  });
  if (!Arr.isReadonlyArrayNonEmpty(columns)) {
    return closeGroup(set, group.id);
  }
  const at = positionIn(group, id);
  if (!at || group.focus !== id) {
    return replace(set, { ...group, columns });
  }
  const column = columns[at.column] ?? Arr.lastNonEmpty(columns);
  const pane = column[at.row] ?? Arr.lastNonEmpty(column);
  return replace(set, { ...group, columns, focus: pane.id });
};

export const placeGroup = <T extends Pane>(
  set: Workspace<T>,
  id: string,
  place: Place,
): Workspace<T> => {
  const moving = set.groups.find((g) => g.id === id);
  const rest = set.groups.filter((g) => g.id !== id);
  const at = place.beside === null ? rest.length : rest.findIndex((g) => g.id === place.beside);
  if (!moving || at === -1) {
    return set;
  }
  const collection = moving.pinned ? undefined : rest[at]?.collection;
  return {
    ...set,
    groups: insertGroup(rest, place.after ? at + 1 : at, { ...moving, collection }),
  };
};

/** Move a named run as a unit. Unlike a single tab, it never joins the drop target. */
export const placeCollection = <T extends Pane>(
  set: Workspace<T>,
  name: string,
  { beside, after }: Place,
): Workspace<T> => {
  const members = set.groups.filter((g) => g.collection?.name === name);
  const rest = set.groups.filter((g) => g.collection?.name !== name);
  const target = rest.find((g) => g.id === beside);
  if (!Arr.isReadonlyArrayNonEmpty(members) || (beside !== null && !target)) {
    return set;
  }
  const neighbor = target?.collection?.name;
  const matches = (g: Group) => (neighbor ? g.collection?.name === neighbor : g === target);
  const at = !target
    ? rest.length
    : target.pinned
      ? rest.findLastIndex((g) => g.pinned) + 1
      : after
        ? rest.findLastIndex(matches) + 1
        : rest.findIndex(matches);
  if (set.groups[at] === members[0]) {
    return set;
  }
  const groups = Arr.appendAll(Arr.appendAll(rest.slice(0, at), members), rest.slice(at));
  return { ...set, groups };
};

/** Nearest edge in relative coordinates, so even a wide pane has a top and bottom. */
export const sideAt = (x: number, y: number, width: number, height: number): Side => {
  const dx = width > 0 ? x / width - 0.5 : 0;
  const dy = height > 0 ? y / height - 0.5 : 0;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx < 0 ? "left" : "right";
  }
  return dy < 0 ? "top" : "bottom";
};
export const opposite = { left: "right", right: "left", top: "bottom", bottom: "top" } as const;
const vertical = (side: Side) => side === "top" || side === "bottom";

// Only a single line can change orientation without reshuffling unrelated panes.
const orient = <T extends Pane>(group: Group<T>, side: Side, span: boolean): Group<T> => {
  const rowsFirst = vertical(side) === span;
  if (Boolean(group.rowsFirst) === rowsFirst || !isSplit(group)) {
    return group;
  }
  if (!span && group.columns.length === 1) {
    return {
      ...group,
      rowsFirst,
      columns: Arr.map(group.columns[0], (pane) => Arr.of(pane)),
      sizes: undefined,
    };
  }
  if (span && group.columns.every((column) => column.length === 1)) {
    return {
      ...group,
      rowsFirst,
      columns: [Arr.map(group.columns, (column) => column[0])],
      sizes: undefined,
    };
  }
  return group;
};

/** Span the outer edge or split just the target pane. Omit span to keep the current orientation. */
export const dock = <T extends Pane>(
  set: Workspace<T>,
  id: string,
  target: string,
  side: Side,
  span?: boolean,
  limits = defaults,
): Workspace<T> => {
  const source = groupOf(set, id);
  const moving = source && panesOf(source).find((pane) => pane.id === id);
  if (!moving || id === target || (source.pinned && !isSplit(source))) {
    return set;
  }
  const rest = close(set, id);
  const original = groupOf(rest, target);
  if (!original) {
    return set;
  }
  const group = span === undefined ? original : orient(original, side, span);
  const at = positionIn(group, target);
  if (!at) {
    return set;
  }
  const after = side === "right" || side === "bottom" ? 1 : 0;
  let columns: Columns<T>;
  if (vertical(side) === Boolean(group.rowsFirst)) {
    if (group.columns.length >= (group.rowsFirst ? limits.maxRows : limits.maxColumns)) {
      return set;
    }
    columns = insertAt(group.columns, at.column + after, Arr.of(moving));
  } else {
    const band = group.columns[at.column];
    if (!band || band.length >= (group.rowsFirst ? limits.maxColumns : limits.maxRows)) {
      return set;
    }
    columns = Arr.map(group.columns, (column, i) =>
      i === at.column ? insertAt(column, at.row + after, moving) : column,
    );
  }
  return replace({ ...rest, active: group.id }, { ...group, columns, focus: moving.id });
};

export const dockNew = <T extends Pane>(
  set: Workspace<T>,
  make: (id: string) => T,
  target: string,
  side: Side,
  span?: boolean,
  limits = defaults,
): Workspace<T> => {
  const opened = open(set, make, true, limits);
  if (opened === set) {
    return set;
  }
  const result = dock(opened, activePane(opened).id, target, side, span, limits);
  return result === opened ? set : result;
};

/** Give a pane its own group without leaving the original split. */
export const separate = <T extends Pane>(
  set: Workspace<T>,
  id: string,
  place?: Place,
): Workspace<T> => {
  const group = groupOf(set, id);
  if (!group || !isSplit(group)) {
    return set;
  }
  const pane = panesOf(group).find((p) => p.id === id);
  if (!pane) {
    return set;
  }
  const rest = close(set, id);
  const beside =
    place?.beside === null
      ? rest.groups.length
      : rest.groups.findIndex((g) => g.id === place?.beside);
  const at =
    beside === -1
      ? rest.groups.findIndex((g) => g.id === group.id) + 1
      : beside + (place?.after ? 1 : 0);
  return {
    ...rest,
    groups: insertGroup(rest.groups, at, {
      ...single(`g${set.next}`, pane),
      collection: beside === -1 ? group.collection : rest.groups[beside]?.collection,
    }),
    next: set.next + 1,
  };
};

/** The focused pane keeps its group's id. */
export const unsplit = <T extends Pane>(set: Workspace<T>, id: string): Workspace<T> => {
  const group = set.groups.find((g) => g.id === id);
  if (!group || !isSplit(group)) {
    return set;
  }
  const singles = Arr.map(Arr.flatten(group.columns), (pane, i) => ({
    ...single(pane.id === group.focus ? group.id : `g${set.next + i}`, pane),
    pinned: pane.id === group.focus ? group.pinned : undefined,
    collection: group.collection,
  }));
  return {
    ...set,
    groups: stripOrder(Arr.flatMap(set.groups, (g) => (g.id === id ? singles : Arr.of(g)))),
    next: set.next + singles.length,
  };
};

/** Left and right cross group boundaries. Top and bottom stay in the current group. */
export const focusToward = <T extends Pane>(set: Workspace<T>, side: Side): Workspace<T> => {
  const group = activeGroup(set);
  const at = positionIn(group, group.focus) ?? { column: 0, row: 0 };
  const delta = side === "left" || side === "top" ? -1 : 1;
  if (vertical(side) === Boolean(group.rowsFirst)) {
    const column = group.columns[at.column + delta];
    if (column) {
      return focus(set, (column[at.row] ?? Arr.lastNonEmpty(column)).id);
    }
  } else {
    const page = group.columns[at.column]?.[at.row + delta];
    if (page) {
      return focus(set, page.id);
    }
  }
  if (vertical(side)) {
    return set;
  }
  const neighbor = set.groups[set.groups.findIndex((g) => g.id === group.id) + delta];
  return neighbor ? select(set, neighbor.id) : set;
};

/** Swap within a band, join a neighboring band or separate at the edge. Keep focus throughout. */
export const moveToward = <T extends Pane>(
  set: Workspace<T>,
  side: Side,
  limits = defaults,
): Workspace<T> => {
  const group = activeGroup(set);
  const id = group.focus;
  const at = positionIn(group, id) ?? { column: 0, row: 0 };
  const column = group.columns[at.column] ?? group.columns[0];
  const delta = side === "left" || side === "top" ? -1 : 1;
  if (!isSplit(group)) {
    if (vertical(side)) {
      return set;
    }
    const neighbor = set.groups[set.groups.findIndex((g) => g.id === group.id) + delta];
    if (!neighbor) {
      return set;
    }
    const edge = side === "left" ? panesOf(neighbor).at(-1) : neighbor.columns[0][0];
    return edge ? dock(set, id, edge.id, opposite[side], undefined, limits) : set;
  }
  if (vertical(side) !== Boolean(group.rowsFirst)) {
    const other = column[at.row + delta];
    return other ? dock(set, id, other.id, side, undefined, limits) : set;
  }
  if (column.length > 1) {
    return dock(
      set,
      id,
      (at.row === 0 ? Arr.lastNonEmpty(column) : column[0]).id,
      side,
      undefined,
      limits,
    );
  }
  const next = group.columns[at.column + delta];
  if (next) {
    return dock(
      set,
      id,
      Arr.lastNonEmpty(next).id,
      group.rowsFirst ? "right" : "bottom",
      undefined,
      limits,
    );
  }
  return focus(separate(set, id, { beside: group.id, after: delta > 0 }), id);
};

const fits = (group: Group): boolean => {
  const sizes = group.sizes;
  return (
    sizes !== undefined &&
    sizes.columns.length === group.columns.length &&
    sizes.rows.length === group.columns.length &&
    group.columns.every((column, i) => sizes.rows[i]?.length === column.length) &&
    [...sizes.columns, ...sizes.rows.flat()].every(
      (weight) => Number.isFinite(weight) && weight > 0,
    )
  );
};

/** Weights belong to positions. A different shape falls back to equal shares. */
export const sizesOf = (group: Group): Sizes =>
  fits(group) && group.sizes !== undefined
    ? group.sizes
    : {
        columns: group.columns.map(() => 1),
        rows: group.columns.map((column) => column.map(() => 1)),
      };

export const resize = <T extends Pane>(
  set: Workspace<T>,
  id: string,
  divider: Divider,
  share: number,
  measured?: Sizes,
): Workspace<T> => {
  const group = set.groups.find((g) => g.id === id);
  if (!group || !Number.isFinite(share)) {
    return set;
  }
  const sizes = sizesOf(group);
  const baseline = measured ?? sizes;
  const weights = divider.axis === "column" ? baseline.columns : baseline.rows[divider.column];
  const a = weights?.[divider.index];
  const b = weights?.[divider.index + 1];
  if (!weights || a === undefined || b === undefined) {
    return set;
  }
  const first = (a + b) * Math.max(0.05, Math.min(0.95, share));
  const moved = weights.map((w, i) =>
    i === divider.index ? first : i === divider.index + 1 ? a + b - first : w,
  );
  const next =
    divider.axis === "column"
      ? { ...sizes, columns: moved }
      : { ...sizes, rows: sizes.rows.map((row, i) => (i === divider.column ? moved : row)) };
  return replace(set, { ...group, sizes: next });
};

export const snapshot = <T extends Pane, A>(
  set: Workspace<T>,
  entry: (pane: T) => A,
): Snapshot<A> => ({
  groups: Arr.map(set.groups, (group) => ({
    columns: Arr.map(group.columns, (column) => Arr.map(column, entry)),
    rowsFirst: group.rowsFirst,
    focus: positionIn(group, group.focus) ?? { column: 0, row: 0 },
    sizes: fits(group) ? group.sizes : undefined,
    name: group.name,
    pinned: group.pinned,
    collection: group.collection,
  })),
  active: Math.max(
    0,
    set.groups.findIndex((group) => group.id === set.active),
  ),
});

/**
 * Rebuild a portable layout, skipping entries the app cannot read. With a match predicate,
 * reserve one slot for the current pane. Reuse its ids at the saved focus when it matches,
 * otherwise insert it after the saved selection. Without a predicate replace the layout.
 */
export const restore = <T extends Pane, A>(
  set: Workspace<T>,
  saved: Snapshot<A>,
  read: (entry: A, id: string) => T | undefined,
  limits = defaults,
  matches?: (pane: T, current: T) => boolean,
): Workspace<T> => {
  const current = activePane(set);
  const home = activeGroup(set).id;
  let next = set.next;
  let budget = limits.maxPanes - (matches ? 1 : 0);
  let active: string | undefined;
  const groups: Array<Group<T>> = [];
  for (const [g, group] of saved.groups.entries()) {
    const selected = g === saved.active;
    const columns: Array<Arr.NonEmptyReadonlyArray<T>> = [];
    let focused: string | undefined;
    let merged = false;
    const outer = group.rowsFirst ? limits.maxRows : limits.maxColumns;
    const inner = group.rowsFirst ? limits.maxColumns : limits.maxRows;
    for (const [c, column] of group.columns.slice(0, outer).entries()) {
      const panes: Array<T> = [];
      for (const [r, entry] of column.slice(0, inner).entries()) {
        const pane = read(entry, `t${next}`);
        if (!pane) {
          continue;
        }
        next++;
        const isFocus = c === group.focus.column && r === group.focus.row;
        if (selected && isFocus && matches?.(pane, current)) {
          panes.push({ ...pane, id: current.id });
          focused = current.id;
          merged = true;
        } else if (budget > 0) {
          budget--;
          panes.push(pane);
          if (isFocus) {
            focused = pane.id;
          }
        }
      }
      if (Arr.isReadonlyArrayNonEmpty(panes)) {
        columns.push(panes);
      }
    }
    if (!Arr.isReadonlyArrayNonEmpty(columns)) {
      continue;
    }
    const id = merged ? home : `g${next++}`;
    groups.push({
      id,
      columns,
      focus: focused ?? columns[0][0].id,
      rowsFirst: group.rowsFirst,
      sizes: group.sizes,
      name: cleanName(group.name, limits),
      pinned: group.pinned,
      collection: group.collection,
    });
    if (!selected) {
      continue;
    }
    if (matches && !merged) {
      groups.push(single(home, current));
    }
    active = matches ? home : id;
  }
  if (matches && active === undefined) {
    groups.push(single(home, current));
    active = home;
  }
  return Arr.isReadonlyArrayNonEmpty(groups)
    ? { ...set, groups: stripOrder(groups), active: active ?? groups[0].id, next }
    : set;
};
