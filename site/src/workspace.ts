import * as Workspace from "@jfalava/ui-effect-ui/workspace";
import { Option, Schema } from "effect";

import { sectionOf, sectionOfAddress } from "./sections.ts";

/** A pane shows one section by its id, or the Overview for `null`. */
const SitePane = Schema.Struct({ id: Schema.String, section: Schema.NullOr(Schema.String) });
export type SitePane = typeof SitePane.Type;
export type Tabs = Workspace.Workspace<SitePane>;
const { Workspace: TabsSchema, Group } = Workspace.schema(SitePane);
const Tabs: Schema.Codec<Tabs, typeof TabsSchema.Encoded> = TabsSchema;

// Closed tabs refer to their former neighbors by id, so save the allocator with both lists.
export const Layout = Schema.Struct({
  set: Tabs,
  recent: Schema.Array(Schema.Struct({ group: Group, order: Schema.Array(Schema.String) })),
});
type Layout = typeof Layout.Type;
export const StorageMode = Schema.Literals(["on", "off", "unavailable"]);
export const workspaceKey = "branding-workspace-v1";
const { maxPanes, maxColumns, maxRows } = Workspace.defaults;

const savedLayout = Schema.fromJsonString(
  Layout.check(
    Schema.makeFilter(({ set, recent }) => {
      if (
        set.next < 1 ||
        set.next >= Number.MAX_SAFE_INTEGER ||
        Workspace.paneCount(set) > maxPanes ||
        !set.groups.some((group) => group.id === set.active) ||
        recent.length > maxPanes
      ) {
        return false;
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
      return [...set.groups, ...recent.map(({ group }) => group)].every((group) => {
        const panes = Workspace.panesOf(group);
        return (
          claim(group.id, "g") &&
          group.columns.length <= (group.rowsFirst ? maxRows : maxColumns) &&
          group.columns.every(
            (column) => column.length <= (group.rowsFirst ? maxColumns : maxRows),
          ) &&
          panes.some((pane) => pane.id === group.focus) &&
          panes.every(
            ({ id, section }) =>
              claim(id, "t") && (section === null || sectionOf(section) !== null),
          )
        );
      });
    }),
  ),
);

export const paneOf =
  (section: string | null) =>
  (id: string): SitePane => ({ id, section });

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
): Layout & { storage: typeof StorageMode.Type } => {
  const section = sectionOfAddress(location);
  const fresh = { set: Workspace.initial(paneOf(section)), recent: [] };
  let text: string | null;
  try {
    text = localStorage.getItem(workspaceKey);
  } catch {
    return { ...fresh, storage: "unavailable" };
  }
  if (text === "off") {
    return { ...fresh, storage: "off" };
  }
  const saved = text && Option.getOrUndefined(Schema.decodeOption(savedLayout)(text));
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
  const spare = set.groups.findLast((group) => group.id !== set.active);
  const room =
    spare && Workspace.paneCount(set) === maxPanes
      ? afterClose(saved, Workspace.closeGroup(set, spare.id))
      : saved;
  return { ...room, set: Workspace.open(room.set, paneOf(section)), storage: "on" };
};
