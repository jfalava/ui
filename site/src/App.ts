import Add01Icon from "@hugeicons/core-free-icons/Add01Icon";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import ArrowRightFromLineIcon from "@hugeicons/core-free-icons/ArrowRightFromLineIcon";
import BrowserIcon from "@hugeicons/core-free-icons/BrowserIcon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import ComputerIcon from "@hugeicons/core-free-icons/ComputerIcon";
import Copy01Icon from "@hugeicons/core-free-icons/Copy01Icon";
import DashboardSquareAddIcon from "@hugeicons/core-free-icons/DashboardSquareAddIcon";
import FolderMoveToIcon from "@hugeicons/core-free-icons/FolderMoveToIcon";
import GithubIcon from "@hugeicons/core-free-icons/GithubIcon";
import HistoryIcon from "@hugeicons/core-free-icons/HistoryIcon";
import Layers01Icon from "@hugeicons/core-free-icons/Layers01Icon";
import Layout2ColumnIcon from "@hugeicons/core-free-icons/Layout2ColumnIcon";
import Layout2RowIcon from "@hugeicons/core-free-icons/Layout2RowIcon";
import Moon02Icon from "@hugeicons/core-free-icons/Moon02Icon";
import PaintBoardIcon from "@hugeicons/core-free-icons/PaintBoardIcon";
import PencilEdit01Icon from "@hugeicons/core-free-icons/PencilEdit01Icon";
import PinIcon from "@hugeicons/core-free-icons/PinIcon";
import PinOffIcon from "@hugeicons/core-free-icons/PinOffIcon";
import RefreshCcwIcon from "@hugeicons/core-free-icons/RefreshCcwIcon";
import Settings01Icon from "@hugeicons/core-free-icons/Settings01Icon";
import Sun03Icon from "@hugeicons/core-free-icons/Sun03Icon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import Undo02Icon from "@hugeicons/core-free-icons/Undo02Icon";
import Unlink02Icon from "@hugeicons/core-free-icons/Unlink02Icon";
import LayoutLeftIcon from "@hugeicons/core-free-icons/LayoutLeftIcon";
import {
  ChromeTabs,
  StripTab,
  TabListPick,
  TabListSearch,
  collectionMenuAnchor,
  tabMenuAnchor,
} from "@jfalava/ui-effect-ui/chrome-tabs";
import { Segmented } from "@jfalava/ui-effect-ui/folio";
import { Frame } from "@jfalava/ui-effect-ui/frame";
import * as Hotkeys from "@jfalava/ui-effect-ui/hotkeys";
import { Icon } from "@jfalava/ui-effect-ui/icon";
import type { IconData } from "@jfalava/ui-effect-ui/icon";
import {
  MenuCheck,
  MenuLabel,
  MenuNote,
  MenuSeparator,
  SidebarMenu,
  ThemeModeSegments,
  themeModeLabels,
} from "@jfalava/ui-effect-ui/menu";
import { matchesQuery, Omnibar } from "@jfalava/ui-effect-ui/omnibar";
import type { Result } from "@jfalava/ui-effect-ui/omnibar";
import { CommandPalette } from "@jfalava/ui-effect-ui/palette";
import {
  ThemeMode,
  applyThemeMode,
  nextThemeMode,
  saveRailCollapsed,
  saveThemeMode,
  systemThemeChanges,
} from "@jfalava/ui-effect-ui/preferences";
import { SettingRow, SettingsWindow } from "@jfalava/ui-effect-ui/settings";
import { Sidebar, SidebarLabel } from "@jfalava/ui-effect-ui/sidebar";
import {
  PaneHint,
  Resizing,
  SplitPanes,
  Stage,
  StageSize,
  dividerShare,
  fitsSplit,
  splitSizes,
} from "@jfalava/ui-effect-ui/split-panes";
import type { Space } from "@jfalava/ui-effect-ui/split-panes";
import { Toasts } from "@jfalava/ui-effect-ui/toast";
import * as Workspace from "@jfalava/ui-effect-ui/workspace";
import { Divider } from "@jfalava/ui-effect-ui/workspace";
import type { Side } from "@jfalava/ui-effect-ui/workspace";
import { Effect, Layer, Option, Schema, Stream } from "effect";
import { Command, Component, Mount, Subscription, UiSchema } from "effect/ui";
import { Html, HtmlCommand } from "effect/ui/html";
import { ListNavigation, Popover, Toaster, ToasterRelay } from "effect/ui/kit";

import { cardsSection, packagesSection, terminalSection } from "./beyond.ts";
import { colorsSection, iconographySection, layoutSection, typographySection } from "./brand.ts";
import { ControlsDemo } from "./demos/ControlsDemo.ts";
import { FolioDemo } from "./demos/FolioDemo.ts";
import { LedgerDemo } from "./demos/LedgerDemo.ts";
import { OmnibarDemo } from "./demos/OmnibarDemo.ts";
import { ToastDemo } from "./demos/ToastDemo.ts";
import { VellumDemo } from "./demos/VellumDemo.ts";
import { GoTo, ShowSection } from "./navigate.ts";
import { row, section, specimen } from "./parts.ts";
import type { OpenSection } from "./parts.ts";
import {
  actions,
  iconOf,
  labelOf,
  pathOf,
  searchIndex,
  sectionGroups,
  sectionOf,
  sectionOfAddress,
} from "./sections.ts";
import {
  afterClose,
  closeCollection,
  closedTabs,
  decodeWorkspaces,
  inRecentOrder,
  paneOf,
  panesNeeded,
  reopenClosed,
  StorageMode,
  Transfer,
  workspaceKey,
  Workspaces,
} from "./workspace.ts";
import type { SitePane, Tabs } from "./workspace.ts";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher.ts";

/**
 * The page's root: the chrome (colour mode, the Sidebar's rail and drawer, the palette and the
 * settings window) and, in a Frame beside the Sidebar, the sections in tabs. Each pane shows one
 * section, or the Overview with all of them, and the address is the focused pane's section, such
 * as `/cards`.
 */

const SOURCE_HREF = "https://github.com/jfalava/ui";
const RAIL_SHORTCUT = "Mod+B";

const themeIcons: Record<ThemeMode, IconData> = {
  light: Sun03Icon,
  dark: Moon02Icon,
  system: ComputerIcon,
};

const SettingsSection = Schema.Literals(["appearance", "sidebar", "tabs"]);
type SettingsSection = typeof SettingsSection.Type;

/**
 * What a drag carries: a pane, to dock beside another or take out of its split; a strip entry,
 * to reorder or move between workspaces; a sidebar entry's section, to open in a tab or beside a pane.
 */
const dragTypes = {
  tab: "application/x-branding-pane",
  group: "application/x-branding-tab",
  collection: "application/x-branding-collection",
  section: "application/x-branding-section",
} as const;
const Dragging = Schema.Struct({
  tab: Schema.NullOr(Schema.String),
  group: Schema.NullOr(Schema.String),
  whole: Schema.optional(Schema.Boolean),
  section: Schema.NullOr(Schema.String),
});
type Dragging = typeof Dragging.Type;

export const AppMessage = UiSchema.TaggedEnum({
  ToggledRail: { fromHeader: Schema.Boolean },
  LeftRail: {},
  RequestedOpenDrawer: {},
  RequestedCloseDrawer: {},
  ClickedTheme: {},
  RequestedOpenMenu: {},
  RequestedCloseMenu: {},
  PickedTheme: { mode: ThemeMode },
  ChangedSystemTheme: {},
  RequestedOpenPalette: {},
  RequestedClosePalette: {},
  SearchedHeader: { query: Schema.String },
  SearchedPalette: { query: Schema.String },
  RequestedOpenSettings: {},
  RequestedCloseSettings: {},
  SelectedSettings: { section: SettingsSection },
  ToggledRestore: {},
  ChangedStorage: { storage: StorageMode },
  ChangedWorkspaces: { workspaces: Workspaces, switching: Schema.Boolean },
  ReceivedWorkspaces: { text: Schema.String },
  UndidGroupChange: {},
  DismissedUndo: {},
  Navigated: { href: Schema.String, isNewTab: Schema.Boolean },
  ChangedAddress: { section: Schema.NullOr(Schema.String) },
  ClickedHeading: { pane: Schema.String, section: Schema.String },
  SelectedGroup: { id: Schema.String },
  FocusedPane: { id: Schema.String },
  ClickedNewTab: {},
  ClickedSplit: { pane: Schema.String, side: Schema.Literals(["right", "bottom"]) },
  ClickedClose: { pane: Schema.String },
  ClickedCloseGroup: {
    group: Schema.String,
    scope: Schema.Literals(["single", "others", "right"]),
  },
  ClickedSeparate: { pane: Schema.String },
  ClickedUnsplit: { group: Schema.String },
  ClickedDuplicate: { group: Schema.String },
  ClickedPin: { group: Schema.String, pinned: Schema.Boolean },
  OpenedGrouping: {
    group: Schema.String,
    edit: Schema.Boolean,
    whole: Schema.optional(Schema.Boolean),
  },
  ClosedCollection: { name: Schema.String },
  AddedToCollection: { name: Schema.String },
  TypedCollection: { draft: Schema.String },
  PickedCollectionColor: { color: Workspace.CollectionColor },
  ClosedGrouping: {},
  JoinedCollection: { name: Schema.NullOr(Schema.String) },
  ChangedCollection: {
    name: Schema.String,
    next: Schema.NullOr(Workspace.Collection),
  },
  PlacedCollection: {
    name: Schema.String,
    beside: Schema.NullOr(Schema.String),
    after: Schema.Boolean,
  },
  ClickedMoveTab: Transfer.fields,
  CanceledMoveTab: {},
  OpenedTabMenu: { ...Transfer.fields, fromKeyboard: Schema.Boolean },
  ClosedTabMenu: {},
  ClickedRename: { group: Schema.String, label: Schema.String },
  TypedName: { text: Schema.String },
  SavedName: { refocus: Schema.Boolean },
  CanceledRename: {},
  OpenedTabList: {},
  ClosedTabList: {},
  FilteredTabs: { query: Schema.String },
  PickedFromTabList: { group: Schema.String },
  MovedInTabList: { from: Schema.Int, key: Schema.String },
  StartedDrag: { dragging: Dragging },
  EndedDrag: {},
  HoveredWorkspaces: {},
  LeftWorkspaces: {},
  HoveredPane: PaneHint.fields,
  LeftPane: { target: Schema.String },
  DroppedOnPane: {
    tab: Schema.NullOr(Schema.String),
    section: Schema.NullOr(Schema.String),
    ...PaneHint.fields,
  },
  HoveredGroup: { group: Schema.String, after: Schema.Boolean },
  LeftGroup: { group: Schema.String },
  DroppedOnStrip: {
    beside: Schema.NullOr(Schema.String),
    after: Schema.Boolean,
    tab: Schema.NullOr(Schema.String),
    group: Schema.NullOr(Schema.String),
    section: Schema.NullOr(Schema.String),
  },
  MeasuredStage: { space: StageSize },
  PressedDivider: { group: Schema.String, divider: Divider, at: Schema.Finite },
  MovedDivider: { at: Schema.Finite },
  ReleasedDivider: {},
  ResizedPanes: { group: Schema.String, divider: Divider, share: Schema.Finite },
});
export type AppMessage = typeof AppMessage.Type;

const AppModel = Schema.Struct({
  theme: ThemeMode,
  isRailCollapsed: Schema.Boolean,
  /** The rail was just collapsed under the pointer; it opens on hover again once left. */
  isRailSettling: Schema.Boolean,
  isDrawerOpen: Schema.Boolean,
  isPaletteOpen: Schema.Boolean,
  headerQuery: Schema.String,
  paletteQuery: Schema.String,
  /** The Sidebar footer's Appearance menu. */
  isMenuOpen: Schema.Boolean,
  settings: Schema.NullOr(SettingsSection),
  ...Workspaces.fields,
  undo: Schema.NullOr(Workspaces),
  workspaceRevision: Schema.Int,
  storage: StorageMode,
  /** The panels' size, which decides whether a split fits. */
  space: StageSize,
  dragging: Schema.NullOr(Dragging),
  workspaceHint: Schema.Boolean,
  paneHint: Schema.NullOr(PaneHint),
  stripHint: Schema.NullOr(Schema.Struct({ group: Schema.String, after: Schema.Boolean })),
  resizing: Schema.NullOr(Resizing),
  tabMenu: Schema.NullOr(Schema.Struct({ ...Transfer.fields, fromKeyboard: Schema.Boolean })),
  grouping: Schema.NullOr(
    Schema.Struct({
      ...Transfer.fields,
      editing: Schema.NullOr(Schema.String),
      draft: Schema.String,
      color: Workspace.CollectionColor,
    }),
  ),
  movingTab: Schema.NullOr(Transfer),
  renaming: Schema.NullOr(
    Schema.Struct({ group: Schema.String, label: Schema.String, draft: Schema.String }),
  ),
  tabQuery: Schema.NullOr(Schema.String),
});
type AppModel = typeof AppModel.Type;

const dragEnded = {
  dragging: null,
  workspaceHint: false,
  paneHint: null,
  stripHint: null,
} as const;
const idleTabs = {
  ...dragEnded,
  resizing: null,
  renaming: null,
  tabMenu: null,
  grouping: null,
  movingTab: null,
  tabQuery: null,
} as const;

// COMMANDS: browser state outside the Model.

const undoId = "workspace-undo";
class UndoToast extends Command.Service<UndoToast>()("UndoToast", {
  args: { title: Schema.NullOr(Schema.String) },
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const toaster = yield* Toaster;
      return ({ title }) =>
        title === null
          ? toaster.close(undoId)
          : toaster.add({ id: undoId, title, type: "info", timeout: 7000 });
    }),
  );
}

const SaveWorkspace = Command.make(
  "SaveWorkspace",
  { args: { ...Workspaces.fields, storage: StorageMode, toggled: Schema.Boolean } },
  ({ name, set, recent, others, storage, toggled }) =>
    Effect.sync(() => {
      try {
        // A second window must not undo an opt-out by saving its own layout.
        if (!toggled && localStorage.getItem(workspaceKey) === "off") {
          return AppMessage.ChangedStorage({ storage: "off" });
        }
        localStorage.setItem(
          workspaceKey,
          storage === "off" ? "off" : JSON.stringify({ name, set, recent, others }),
        );
        return Component.noop;
      } catch {
        return AppMessage.ChangedStorage({ storage: "unavailable" });
      }
    }),
);

const SaveTheme = Command.make("SaveTheme", { args: { mode: ThemeMode } }, ({ mode }) =>
  Effect.sync(() => {
    saveThemeMode(mode);
    return Component.noop;
  }),
);

const RepaintSystemTheme = Command.make("RepaintSystemTheme", {}, () =>
  Effect.sync(() => {
    applyThemeMode("system");
    return Component.noop;
  }),
);

const SaveRail = Command.make(
  "SaveRail",
  { args: { isCollapsed: Schema.Boolean } },
  ({ isCollapsed }) =>
    Effect.sync(() => {
      saveRailCollapsed(isCollapsed);
      return Component.noop;
    }),
);

/** A pane that changes section starts at its top, as a page does. */
const ScrollPaneTop = Command.make("ScrollPaneTop", { args: { pane: Schema.String } }, ({ pane }) =>
  Effect.sync(() => {
    document.getElementById(`pane-${pane}`)?.closest(".ui-pane-body")?.scrollTo({ top: 0 });
    return Component.noop;
  }),
);

// TABS: what each step does to the workspace, kept apart from the Messages that ask for it.

/** The address follows the focused pane: a step that changes its section writes its path. */
const follow = (before: Tabs, after: Tabs) => {
  const section = Workspace.activePane(after).section;
  return Workspace.activePane(before).section === section ? [] : [ShowSection.make({ section })];
};

/** Shows a section in the focused pane, as a link would; the pane starts at its top. */
const showIn = (set: Tabs, section: string | null): Tabs =>
  Workspace.updatePane(set, Workspace.activePane(set).id, (pane) => ({ ...pane, section }));

const labelOfGroup = (group: Workspace.Group<SitePane>) =>
  Workspace.panesOf(group)
    .map((pane) => labelOf(pane.section))
    .join(" · ");

const listedTabs = (set: Tabs, query: string, recent: AppModel["recent"] = []) => {
  const term = query.trim().toLowerCase();
  const match = (group: Workspace.Group<SitePane>) =>
    !term ||
    `${group.collection?.name ?? ""} ${group.name ?? ""} ${labelOfGroup(group)}`
      .toLowerCase()
      .includes(term);
  return [
    ...set.groups.filter(match),
    ...recent.filter((entry) => closedTabs(entry).some(match)).map((entry) => entry.group),
  ];
};

/**
 * A pane, or a sidebar entry by its section, docked beside a pane: the workspace it makes, or why
 * it can't, the limits on panes or the room left for them.
 */
const planDrop = (
  set: Tabs,
  space: Space,
  { tab, section, target, side, span }: Pick<Dragging, "tab" | "section"> & typeof PaneHint.Type,
) => {
  const next =
    tab !== null
      ? Workspace.dock(set, tab, target, side, span)
      : section !== null
        ? Workspace.dockNew(set, paneOf(sectionOf(section)), target, side, span)
        : set;
  if (next === set) {
    return "limit" as const;
  }
  return fitsSplit(Workspace.activeGroup(next), space) ? next : ("space" as const);
};

const dropErrors = {
  limit: `A tab holds ${Workspace.defaults.maxColumns} columns of ${Workspace.defaults.maxRows} panes, and the page ${Workspace.defaults.maxPanes} panes`,
  space: "Not enough room for another pane. Enlarge the window or close a pane.",
} as const;

/** Splitting docks the Overview beside the addressed pane. */
const splitOf = (set: Tabs, space: Space, pane: string, side: "right" | "bottom") =>
  planDrop(set, space, {
    tab: null,
    section: "top",
    target: pane,
    side,
    span: false,
  });

// VIEW

const sidebarView = (h: Html.H<AppMessage>, model: AppModel) => {
  const shown = Workspace.activePane(model.set).section;
  // A plain click shows the section in the focused pane and puts the phones' drawer away; a
  // click with a modifier is the browser's. Dragged, the entry opens in a tab or beside a pane.
  const link = (section: string | null, label: string, icon: IconData) => {
    const href = pathOf(section);
    const dragged = section ?? "top";
    return h.a
      .attrs({ href, "aria-current": section === shown ? "page" : undefined })
      .on(
        "click",
        ({ button, ctrl, meta, shift, alt }) =>
          button === 0 && !ctrl && !meta && !shift && !alt
            ? AppMessage.Navigated({ href, isNewTab: false })
            : undefined,
        { preventDefault: true },
      )
      .draggable({ [dragTypes.section]: dragged }, { effectAllowed: "move" })
      .on(
        "dragstart",
        AppMessage.StartedDrag({ dragging: { tab: null, group: null, section: dragged } }),
      )
      .on("dragend", AppMessage.EndedDrag())
      .children(SidebarLabel(h, icon, label));
  };
  return Sidebar(h, {
    brand: h.a
      .attr("href", pathOf(null))
      .on("click", AppMessage.Navigated({ href: pathOf(null), isNewTab: false }), {
        preventDefault: true,
      })
      .attr("aria-label", "Branding by JFA")
      .class("font-sans text-base font-bold tracking-tight text-heading no-underline")
      // The byline after the name, as jfa.dev's headers draw it.
      .children(
        h.span.children(
          h.span.class("uppercase").children("Branding"),
          h.span
            .class("pl-1 text-xs font-medium text-(--jfa-sidebar-muted-ink)")
            .children("by JFA"),
        ),
      ),
    navLabel: "Sections",
    home: link(null, labelOf(null), iconOf(null)),
    groups: sectionGroups.map((group) => ({
      label: group.label,
      items: group.items.map((item) => link(item.id, item.label, item.icon)),
    })),
    footer: [
      h.a
        .attrs({ href: SOURCE_HREF, target: "_blank", rel: "noopener noreferrer" })
        .children(SidebarLabel(h, GithubIcon, "Source")),
      SidebarMenu(h, {
        open: model.isMenuOpen,
        icon: themeIcons[model.theme],
        label: "Appearance",
        onOpen: AppMessage.RequestedOpenMenu(),
        onClose: () => AppMessage.RequestedCloseMenu(),
        children: [
          MenuLabel(h, "Mode"),
          ThemeModeSegments(h, {
            current: model.theme,
            onChange: (mode) => AppMessage.PickedTheme({ mode }),
          }),
          MenuSeparator(h),
          MenuLabel(h, "Desktop sidebar"),
          MenuCheck(h, {
            label: "Collapse to a rail",
            checked: model.isRailCollapsed,
            onChange: () => AppMessage.ToggledRail({ fromHeader: false }),
          }),
          MenuNote(
            h,
            model.isDrawerOpen
              ? "Saved in this browser."
              : `Toggle the rail with ${Hotkeys.labelOf(RAIL_SHORTCUT)}.`,
          ),
        ],
      }),
      h.button
        .attr("type", "button")
        .on("click", AppMessage.RequestedOpenSettings())
        .children(SidebarLabel(h, Settings01Icon, "Settings")),
    ],
    isRailCollapsed: model.isRailCollapsed,
    isRailSettling: model.isRailSettling,
    toggleLabel: `${model.isRailCollapsed ? "Expand" : "Collapse"} sidebar (${Hotkeys.labelOf(RAIL_SHORTCUT)})`,
    onToggleRail: AppMessage.ToggledRail({ fromHeader: true }),
    onLeaveRail: AppMessage.LeftRail(),
    drawer: {
      open: model.isDrawerOpen,
      title: "Sections",
      closeLabel: "Close sections",
      onOpen: AppMessage.RequestedOpenDrawer(),
      onClose: AppMessage.RequestedCloseDrawer(),
    },
  });
};

// Tab ids are only unique inside a workspace. Resolve against the current layouts on pick.
const workspaceHref = (name: string, tab?: string) => `workspace:${JSON.stringify([name, tab])}`;

const searchProps = (model: AppModel, query: string) => {
  const spaces = model.others.map(({ name, set }): Result => {
    const href = workspaceHref(name);
    const count = set.groups.length;
    return {
      key: href,
      href,
      kind: "action",
      title: name,
      icon: Layers01Icon,
      meta: `${count} ${count === 1 ? "tab" : "tabs"}`,
      thumb: null,
      pills: [],
    };
  });
  const tabs: Result[] = [];
  if (query) {
    for (const { name, set } of inRecentOrder(model)) {
      for (const group of set.groups) {
        const panes = labelOfGroup(group);
        const title = group.name ?? panes;
        const collection = group.collection?.name ?? "";
        if (matchesQuery(query, name, title, collection, panes)) {
          const href = workspaceHref(name, group.id);
          tabs.push({
            key: href,
            href,
            title,
            kind: "record",
            icon: Workspace.isSplit(group)
              ? Layout2ColumnIcon
              : iconOf(group.columns[0][0].section),
            thumb: null,
            meta: collection || (group.name ? panes : ""),
            pills: [{ text: name, tone: "plain" }],
          });
        }
      }
    }
  }
  return {
    // The built-in index always comes first. Rank sections after live tab matches here.
    index: [],
    searching: false,
    live: true,
    suggestions: [
      { label: "Switch workspace", items: spaces.slice(0, 4) },
      { label: "Actions", items: searchIndex.filter((item) => item.kind === "action") },
    ],
    results: [
      {
        source: "workspaces",
        label: "Switch workspace",
        query,
        items: spaces.filter(({ title }) => matchesQuery(query, title)),
      },
      { source: "tabs", label: "Open tabs", query, items: tabs },
      {
        source: "sections",
        label: "Sections and actions",
        query,
        items: searchIndex
          .filter(({ title, meta }) => matchesQuery(query, title, meta))
          .slice(0, 6),
      },
    ],
  };
};

const search = (h: Html.H<AppMessage>, model: AppModel) =>
  Omnibar(h, {
    key: "site-search",
    props: {
      id: "site-search",
      placeholder: model.space.phone ? "Search" : "Search tabs, workspaces and sections",
      page: null,
      ...searchProps(model, model.headerQuery),
      big: false,
    },
    onEmit: {
      ChangedText: () => undefined,
      SubmittedText: () => undefined,
      PickedCondition: () => undefined,
      RemovedFilter: () => undefined,
      Navigated: (navigation) => AppMessage.Navigated(navigation),
      SearchedRecords: ({ query }) => AppMessage.SearchedHeader({ query }),
      SearchedAll: () => undefined,
    },
  });

const palette = (h: Html.H<AppMessage>, model: AppModel) =>
  CommandPalette(h, {
    key: "palette",
    props: {
      id: "palette",
      open: model.isPaletteOpen,
      placeholder: "Find a tab, workspace, section or action",
      ...searchProps(model, model.paletteQuery),
      labels: { newTabHint: "{keys} opens a section in a new tab" },
    },
    onEmit: {
      RequestedOpen: () => AppMessage.RequestedOpenPalette(),
      RequestedClose: () => AppMessage.RequestedClosePalette(),
      Navigated: (navigation) => AppMessage.Navigated(navigation),
      SearchedRecords: ({ query }) => AppMessage.SearchedPalette({ query }),
      SearchedAll: () => undefined,
    },
  });

const settingsWindow = (h: Html.H<AppMessage>, model: AppModel) =>
  SettingsWindow(h, {
    open: model.settings !== null,
    groups: [
      [
        { id: "appearance", label: "Appearance", icon: PaintBoardIcon },
        { id: "sidebar", label: "Sidebar", icon: LayoutLeftIcon },
        { id: "tabs", label: "Tabs", icon: BrowserIcon },
      ],
    ],
    active: model.settings ?? "appearance",
    onSelect: (section) => AppMessage.SelectedSettings({ section }),
    onClose: () => AppMessage.RequestedCloseSettings(),
    children:
      model.settings === "tabs"
        ? [
            SettingRow(h, {
              as: "label",
              label: "Restore workspace",
              hint:
                model.storage === "unavailable"
                  ? "This browser can’t save the layout. Changes last for this visit only."
                  : model.storage === "on"
                    ? "Keep all workspaces in this browser. Turn off to clear every saved workspace."
                    : "Start with one tab next time. Your workspaces stay open for this visit.",
              control: h.input
                .class("restore-switch")
                .attrs({ type: "checkbox", role: "switch", "aria-label": "Restore workspace" })
                .checked(model.storage === "on")
                .disabled(model.storage === "unavailable")
                .on("change", AppMessage.ToggledRestore()),
            }),
          ]
        : model.settings === "sidebar"
          ? [
              SettingRow(h, {
                as: "label",
                label: "Collapse to a rail",
                hint: `Icons only, wider on hover. ${Hotkeys.labelOf(RAIL_SHORTCUT)} switches it anywhere.`,
                control: h.input
                  .attrs({ type: "checkbox", role: "switch" })
                  .checked(model.isRailCollapsed)
                  .on("change", AppMessage.ToggledRail({ fromHeader: false })),
              }),
            ]
          : [
              SettingRow(h, {
                label: "Colour mode",
                hint: "System follows your device. Saved in this browser.",
                control: Segmented(h, {
                  label: "Colour mode",
                  options: [
                    ["system", "System"],
                    ["light", "Light"],
                    ["dark", "Dark"],
                  ],
                  current: model.theme,
                  onChange: (mode) => AppMessage.PickedTheme({ mode }),
                }),
              }),
            ],
  });

const intro = (h: Html.H<AppMessage>) =>
  h.header
    .class("max-w-3xl space-y-6 pt-4 pb-10")
    .children(
      h.div
        .class("space-y-1")
        .children(
          h.p
            .class("font-sans text-2xl font-semibold tracking-tight sm:text-4xl")
            .children("ui.jfa.dev"),
          h.p
            .class(
              "font-serif text-2xl leading-[0.95] font-semibold tracking-tighter uppercase sm:text-4xl",
            )
            .children("Weekend groceries"),
          h.p.class("font-mono text-lg sm:text-2xl").children("⌘⇧U"),
        ),
      h.p
        .class("reading-measure type-body text-muted-foreground")
        .children(
          "jfalava's brand and the UI built on it, from jfalava/ui: the tokens and type, the Effect UI blocks in their shared look, and what the same brand draws beyond the web, from share cards to terminal output. Every block here is live; this page is drawn with them. Click a section's heading, or drag a sidebar entry onto the tabs, to open it in a tab of its own.",
        ),
    );

/**
 * One section, by its id, as the pane `scope` draws it: the demos' keys and element ids
 * start with the pane's id, so the same section can show in several panes at once.
 */
const sectionView = (
  h: Html.H<AppMessage>,
  model: AppModel,
  scope: string,
  id: string,
  open: OpenSection<AppMessage>,
) => {
  switch (id) {
    case "typography":
      return typographySection(h, open);
    case "colors":
      return colorsSection(h, open);
    case "iconography":
      return iconographySection(h, open);
    case "layout":
      return layoutSection(h, open);
    case "controls":
      return section(h, {
        id,
        open,
        title: "Controls",
        description:
          "@jfalava/ui-look's own controls, for what an app draws around the blocks: buttons, cards, fields, a status select, pills, tabs and key caps.",
        content: ControlsDemo(h, { key: `${scope}-controls-demo`, props: {} }),
      });
    case "frame":
      return section(h, {
        id,
        open,
        title: "Sidebar and Frame",
        description:
          "This page's own chrome. The Sidebar collapses to a rail on desktop and becomes a drawer on phones; the Frame is the sticky header with the page's title and search, then the page. Appearance, in its footer, is a SidebarMenu: quick settings in a popover from @jfalava/ui-effect-ui/menu. The colour mode and the rail are kept with @jfalava/ui-effect-ui/preferences, which also paints the mode before first paint.",
        content: specimen(
          h,
          null,
          row(h, [
            h.button
              .class("ui-button")
              .attrs({ type: "button", "aria-keyshortcuts": Hotkeys.resolveMod(RAIL_SHORTCUT) })
              .on("click", AppMessage.ToggledRail({ fromHeader: false }))
              .children(model.isRailCollapsed ? "Expand the sidebar" : "Collapse the sidebar"),
            h.button
              .class("ui-button")
              .attr("type", "button")
              .on("click", AppMessage.ClickedTheme())
              .children(`Colour mode: ${themeModeLabels[model.theme]}`),
          ]),
        ),
      });
    case "workspace": {
      const split = splitOf(model.set, model.space, scope, "right");
      return section(h, {
        id,
        open,
        title: "Tabs and panes",
        description:
          "Use the workspace name beside search to switch layouts or create one. Right-click a tab or group, press Shift+F10, or hold it on a phone for its menu. Drag a group to reorder it or drop it on a workspace. All tabs searches open and recently closed tabs and restores a closed group in one go. Drag a sidebar link to the strip to open a tab, or to a pane edge to split it. Drag a pane by its title to move it. Drag the divider to resize, or double-click to balance the panes.",
        content: [
          specimen(
            h,
            null,
            row(h, [
              h.button
                .class("ui-button")
                .attr("type", "button")
                .on("click", AppMessage.ClickedNewTab())
                .children("Open a tab"),
              h.button
                .class("ui-button")
                .attrs({
                  type: "button",
                  title: typeof split === "string" ? dropErrors[split] : undefined,
                })
                .disabled(typeof split === "string")
                .on("click", AppMessage.ClickedSplit({ pane: scope, side: "right" }))
                .children("Split this pane"),
            ]),
          ),
        ],
      });
    }
    case "omnibar":
      return section(h, {
        id,
        open,
        title: "Omnibar and CommandPalette",
        description:
          "Search all workspaces, open tabs, sections and actions in the header or press ⌘K (Ctrl+K elsewhere) for the palette. Combine a workspace or group name with a pane title to find a tab. ⌘Enter opens a section in a new tab. Below, an Omnibar searches a page of its own: a scope chip, stack: conditions typed or picked from + Filter, and removable chips.",
        content: [
          specimen(
            h,
            null,
            row(
              h,
              h.button
                .class("ui-button")
                .attr("type", "button")
                .on("click", AppMessage.RequestedOpenPalette())
                .children("Open the palette", Hotkeys.ShortcutHint(h, "Mod+K", "muted")),
            ),
          ),
          specimen(
            h,
            "A page's search",
            OmnibarDemo(h, { key: `${scope}-omnibar-demo`, props: { scope } }),
          ),
        ],
      });
    case "toasts":
      return section(h, {
        id,
        open,
        title: "Toasts",
        description:
          "Toasts wraps the app once; anything below it posts to Effect's ToastProvider. A toast with the id of one on screen replaces it, so repeated feedback never piles up. Swipe one sideways to dismiss it.",
        content: ToastDemo(h, { key: `${scope}-toast-demo`, props: {} }),
      });
    case "ledger":
      return section(h, {
        id,
        open,
        title: "Ledger",
        description:
          "Select Package or Stack to sort, again to reverse, and a third time to restore manual order. Drag a handle or use Enter and the arrow keys to move rows and columns.",
        content: LedgerDemo(h, { key: `${scope}-ledger-demo`, props: {} }),
      });
    case "vellum":
      return section(h, {
        id,
        open,
        title: "Vellum",
        description:
          "A Markdown body edited one block at a time. Click a block to edit its Markdown in place and get its controls on top of it: move it, add beside it, turn it into another kind. They float as icons or, with controls set to labelled, sit in the block with words.",
        content: VellumDemo(h, { key: `${scope}-vellum-demo`, props: { scope } }),
      });
    case "folio":
      return section(h, {
        id,
        open,
        title: "Folio",
        description:
          "A full-window writer for one record, in a window here. Its History undoes per word, Save validates each field against a Schema, Details opens the side panel, and phones get their own bar.",
        content: FolioDemo(h, { key: `${scope}-folio-demo`, props: { scope } }),
      });
    case "settings":
      return section(h, {
        id,
        open,
        title: "SettingsWindow",
        description:
          "Settings in a window over the app: sections down the left, a row of tabs on phones, and SettingRow for a label, a hint and a control. These settings are this page's own.",
        content: row(
          h,
          h.button
            .class("ui-button")
            .attr("type", "button")
            .on("click", AppMessage.RequestedOpenSettings())
            .children("Open settings"),
        ),
      });
    case "hotkeys":
      return section(h, {
        id,
        open,
        title: "Hotkeys",
        description:
          "Key bindings as a Stream of Messages for a Subscription, through TanStack Hotkeys, which matches chords as each platform types them. Key caps name keys as your platform does. This page binds:",
        content: h.dl
          .class("grid max-w-xl grid-cols-[auto_1fr] items-center gap-x-6 gap-y-3 text-sm")
          .children(
            (
              [
                ["Mod+K", "Open the palette"],
                [Hotkeys.commandChord("J"), "Return to the previous workspace"],
                [RAIL_SHORTCUT, "Collapse or expand the sidebar"],
                ["/", "Search this page"],
              ] as const
            ).flatMap(([keys, what]) => [
              h.dt.children(Hotkeys.Kbd(h, Hotkeys.keysOf(keys))),
              h.dd.class("text-muted-foreground").children(what),
            ]),
          ),
      });
    case "cards":
      return cardsSection(h, open);
    case "terminal":
      return terminalSection(h, open);
    case "packages":
      return packagesSection(h, open);
    default:
      return false;
  }
};

/** A pane: its section, or the Overview's introduction and every section in the Sidebar's order. */
const paneContent = (h: Html.H<AppMessage>, model: AppModel, pane: SitePane) => {
  const open = (section: string) => AppMessage.ClickedHeading({ pane: pane.id, section });
  return h.div
    .attr("id", `pane-${pane.id}`)
    .class("px-4 pb-10 sm:px-6 lg:px-8")
    .children(
      pane.section === null
        ? [
            intro(h),
            h.div
              .class("divide-y divide-border border-t border-border")
              .children(
                sectionGroups.flatMap((group) =>
                  group.items.map((item) => sectionView(h, model, pane.id, item.id, open)),
                ),
              ),
          ]
        : sectionView(h, model, pane.id, pane.section, open),
    );
};

const splitLabels = {
  resizeColumns: "Resize columns",
  resizePages: "Resize panes",
  resizeHint: "Drag or use the arrow keys to resize, double-click to even out",
  minimum: { column: "Minimum width", row: "Minimum height" },
  dock: {
    left: (label: string) => `Dock ${label} on the left`,
    right: (label: string) => `Dock ${label} on the right`,
    top: (label: string) => `Dock ${label} above`,
    bottom: (label: string) => `Dock ${label} below`,
  } satisfies Record<Side, (label: string) => string>,
  fullColumn: "Full-height column",
  inColumn: "Within this column",
  dragPage: (label: string) => `Drag ${label} beside another pane, or onto the tabs`,
  separate: (label: string) => `Move ${label} to a tab of its own`,
  close: (label: string) => `Close ${label}`,
};

const CollectionName = Html.ref("CollectionName", "input");
const groupingView = (h: Html.H<AppMessage>, { set, grouping }: AppModel) => {
  const tab = set.groups.find((group) => group.id === grouping?.group);
  const current = tab?.collection;
  const names = new Map<string, { count: number; color: Workspace.CollectionColor }>();
  for (const { collection } of set.groups) {
    if (collection) {
      names.set(collection.name, {
        count: (names.get(collection.name)?.count ?? 0) + 1,
        color: collection.color ?? "plum",
      });
    }
  }
  const editing = grouping?.editing;
  const color = grouping?.color ?? "plum";
  const draft = Workspace.cleanName(grouping?.draft);
  const taken = draft && draft !== editing && names.has(draft);
  if (current) {
    names.delete(current.name);
  }
  const join = (name: string | null) => AppMessage.JoinedCollection({ name });
  const submit =
    editing && current
      ? AppMessage.ChangedCollection({
          name: editing,
          next: { ...current, name: draft ?? editing, color },
        })
      : join(draft ?? "");
  return Popover(h, {
    key: "tab-groups",
    props: {
      open: Boolean(tab),
      anchor: tab && (grouping?.whole ? collectionMenuAnchor(tab.id) : tabMenuAnchor(tab.id)),
      side: "bottom",
      align: "start",
      sideOffset: 5,
      collisionPadding: 8,
      finalFocus: false,
    },
    onEmit: {
      RequestedOpen: () => undefined,
      RequestedClose: () => AppMessage.ClosedGrouping(),
      Settled: () => undefined,
    },
    view: (popover) =>
      h.div.class("ui-contents").children(
        popover.portal(h.div)?.children(
          popover
            .positioner(h.div)
            .class("ui-tab-list-positioner")
            .children(
              popover
                .popup(h.div)
                .class("ui-tab-list workspace-list group-picker")
                .children(
                  popover
                    .title(h.h2)
                    .class("ui-tab-list-recent truncate shrink-0")
                    .children(
                      editing
                        ? "Edit group"
                        : tab
                          ? `Tab group · ${tab.name ?? labelOfGroup(tab)}`
                          : "Tab group",
                    ),
                  h.form
                    .class("space-y-2 p-2 shrink-0")
                    .on("submit", submit, { preventDefault: true })
                    .children(
                      h.div.class("flex items-center gap-2").children(
                        h.label.class("ui-field min-w-0 flex-1").children(
                          popover
                            .initialFocus(h.input)
                            .ref(CollectionName)
                            .attrs({
                              type: "text",
                              "aria-label": "Group name",
                              placeholder: editing ? "Group name" : "New group name",
                              autocomplete: "off",
                              maxlength: String(Workspace.defaults.maxName),
                              "aria-invalid": taken ? "true" : undefined,
                            })
                            .value(grouping?.draft ?? "")
                            .on("input", ({ value }) =>
                              AppMessage.TypedCollection({ draft: value }),
                            ),
                        ),
                        h.button
                          .class("ui-button")
                          .attrs({ type: "submit", "data-variant": "primary" })
                          .disabled(
                            !draft ||
                              Boolean(taken) ||
                              (draft === editing && color === (current?.color ?? "plum")),
                          )
                          .children(editing ? "Save" : "Create"),
                      ),
                      h.fieldset.class("group-colors").children(
                        h.legend.class("sr-only").children("Group color"),
                        Workspace.CollectionColor.literals.map((value) => {
                          const label = value.charAt(0).toUpperCase() + value.slice(1);
                          return h.label
                            .key(value)
                            .attrs({ title: label, "data-group-color": value })
                            .children(
                              h.input
                                .attrs({ type: "radio", name: "group-color", "aria-label": label })
                                .checked(color === value)
                                .on("change", AppMessage.PickedCollectionColor({ color: value })),
                              h.span.children(color === value && Icon(h, Tick02Icon, "ui-icon-sm")),
                            );
                        }),
                      ),
                      taken &&
                        h.p
                          .class("text-sm text-destructive")
                          .attr("role", "alert")
                          .children("That group already exists."),
                    ),
                  !grouping?.whole &&
                    names.size > 0 &&
                    h.div.class("ui-tab-list-items").children(
                      h.p
                        .class("ui-tab-list-recent")
                        .children(current ? "Move tab to" : "Add to existing group"),
                      h.ul.children(
                        [...names].map(([name, entry]) => {
                          return h.li
                            .key(name)
                            .class("ui-tab-list-item")
                            .children(
                              h.button
                                .class("ui-tab-list-pick")
                                .attrs({
                                  type: "button",
                                  "data-group-color": entry.color,
                                  title: name,
                                })
                                .on("click", join(name))
                                .children(
                                  h.span.class("truncate flex-1").children(name),
                                  `${entry.count} ${entry.count === 1 ? "tab" : "tabs"}`,
                                ),
                            );
                        }),
                      ),
                    ),
                  !grouping?.whole && editing && tab && h.div.class("ui-menu-separator shrink-0"),
                  !grouping?.whole &&
                    editing &&
                    tab &&
                    h.button
                      .class("workspace-new")
                      .attr("type", "button")
                      .on("click", AppMessage.ClickedMoveTab({ group: tab.id, whole: true }))
                      .children(
                        Icon(h, FolderMoveToIcon, "ui-icon-sm"),
                        "Move group to workspace…",
                      ),
                  !grouping?.whole &&
                    editing &&
                    tab &&
                    h.button
                      .class("workspace-new")
                      .attr("type", "button")
                      .on("click", AppMessage.OpenedGrouping({ group: tab.id, edit: false }))
                      .children(Icon(h, Add01Icon, "ui-icon-sm"), "Move to new group…"),
                  !grouping?.whole &&
                    editing &&
                    h.button
                      .class("workspace-new")
                      .attr("type", "button")
                      .on("click", join(null))
                      .children(Icon(h, Unlink02Icon, "ui-icon-sm"), "Remove tab from group"),
                  !grouping?.whole &&
                    editing &&
                    h.button
                      .class("workspace-new")
                      .attr("type", "button")
                      .on(
                        "click",
                        AppMessage.ChangedCollection({
                          name: editing,
                          next: null,
                        }),
                      )
                      .children(Icon(h, Layers01Icon, "ui-icon-sm"), "Dissolve group"),
                ),
            ),
        ),
      ),
  });
};

const tabsView = (h: Html.H<AppMessage>, model: AppModel) => {
  const { set, dragging, paneHint, space } = model;
  // While a pane or a sidebar entry is dragged over a pane, the tab on screen shows where it
  // would land, or why it can't.
  const projecting =
    dragging !== null && (dragging.tab !== null || dragging.section !== null) && !space.phone;
  const plan =
    projecting && paneHint !== null
      ? planDrop(set, space, { ...dragging, ...paneHint })
      : undefined;
  const preview =
    typeof plan === "string"
      ? dropErrors[plan]
      : plan !== undefined && paneHint !== null
        ? {
            group: Workspace.activeGroup(plan),
            incoming: Workspace.activePane(plan),
            side:
              dragging?.tab === paneHint.target ? Workspace.opposite[paneHint.side] : paneHint.side,
          }
        : undefined;

  const mark = (pane: SitePane) => Icon(h, iconOf(pane.section), "ui-icon-sm");
  const splitButton = (pane: SitePane) => {
    const split = splitOf(set, space, pane.id, "right");
    const label = `Split ${labelOf(pane.section)} to the right`;
    return h.button
      .class("ui-pane-button")
      .attrs({
        type: "button",
        "aria-label": label,
        title: typeof split === "string" ? dropErrors[split] : label,
      })
      .disabled(typeof split === "string")
      .on("click", AppMessage.ClickedSplit({ pane: pane.id, side: "right" }))
      .children(Icon(h, DashboardSquareAddIcon, "ui-icon-sm"));
  };
  const groupView = (group: Workspace.Group<SitePane>) =>
    SplitPanes(h, {
      group,
      space,
      resizing: model.resizing,
      projecting: group.id === set.active && projecting,
      preview,
      labels: splitLabels,
      label: (pane) => labelOf(pane.section),
      mark,
      actions: (pane) => !space.phone && splitButton(pane),
      content: (pane) => paneContent(h, model, pane),
      tabType: dragTypes.tab,
      externalTypes: [dragTypes.section],
      onFocus: ({ id }) => AppMessage.FocusedPane({ id }),
      onDragStart: ({ id }) =>
        AppMessage.StartedDrag({ dragging: { tab: id, group: null, section: null } }),
      onDragEnd: AppMessage.EndedDrag(),
      onHover: (hint) => AppMessage.HoveredPane(hint),
      onLeave: (target) => AppMessage.LeftPane({ target }),
      onDrop: (hint, data) =>
        AppMessage.DroppedOnPane({
          ...hint,
          tab: data[dragTypes.tab] ?? null,
          section: data[dragTypes.section] ?? null,
        }),
      onSeparate: ({ id }) => AppMessage.ClickedSeparate({ pane: id }),
      onClose: ({ id }) => AppMessage.ClickedClose({ pane: id }),
      onPress: (event) => AppMessage.PressedDivider(event),
      onMove: (at) => AppMessage.MovedDivider({ at }),
      onRelease: AppMessage.ReleasedDivider(),
      onResize: (event) => AppMessage.ResizedPanes(event),
    });

  // Split beside this tab's focused pane, even when another tab is active.
  const menuGroup = set.groups.find((group) => group.id === model.tabMenu?.group);
  const lastTab = set.groups.length === 1;
  const closeTitle = lastTab ? "Reset" : "Close";
  const closeIcon = lastTab ? RefreshCcwIcon : Cancel01Icon;
  const closeOf = (group: Workspace.Group<SitePane>) =>
    AppMessage.ClickedCloseGroup({ group: group.id, scope: "single" });
  const latest = model.recent[0];
  const free = Workspace.defaults.maxPanes - Workspace.paneCount(set);
  const pick = (group: string) => AppMessage.PickedFromTabList({ group });
  const collection = model.tabMenu?.whole && menuGroup?.collection;
  const tabMenu =
    menuGroup === undefined
      ? []
      : collection
        ? [
            {
              value: "edit",
              label: "Name and color…",
              icon: PaintBoardIcon,
              disabled: false,
              message: AppMessage.OpenedGrouping({ group: menuGroup.id, edit: true, whole: true }),
            },
            {
              value: "fold",
              label: collection.collapsed ? "Expand group" : "Collapse group",
              icon: collection.collapsed ? ArrowRight01Icon : ArrowDown01Icon,
              disabled: false,
              message: AppMessage.ChangedCollection({
                name: collection.name,
                next: { ...collection, collapsed: !collection.collapsed },
              }),
            },
            {
              value: "add",
              label: "New tab in group",
              icon: Add01Icon,
              separatorBefore: true,
              disabled: free <= 0,
              message: AppMessage.AddedToCollection({ name: collection.name }),
            },
            {
              value: "move",
              label: "Move to workspace…",
              icon: FolderMoveToIcon,
              disabled: false,
              message: AppMessage.ClickedMoveTab({ group: menuGroup.id, whole: true }),
            },
            {
              value: "dissolve",
              label: "Dissolve group",
              icon: Unlink02Icon,
              separatorBefore: true,
              disabled: false,
              message: AppMessage.ChangedCollection({ name: collection.name, next: null }),
            },
            {
              value: "close",
              label: "Close group",
              icon: Cancel01Icon,
              disabled: false,
              message: AppMessage.ClosedCollection({ name: collection.name }),
            },
          ]
        : [
            {
              value: "rename",
              label: "Rename",
              icon: PencilEdit01Icon,
              disabled: false,
              message: AppMessage.ClickedRename({
                group: menuGroup.id,
                label: labelOfGroup(menuGroup),
              }),
            },
            {
              value: "duplicate",
              label: "Duplicate",
              icon: Copy01Icon,
              disabled: Workspace.duplicate(set, menuGroup.id) === set,
              message: AppMessage.ClickedDuplicate({ group: menuGroup.id }),
            },
            {
              value: "pin",
              label: menuGroup.pinned ? "Unpin tab" : "Pin tab",
              icon: menuGroup.pinned ? PinOffIcon : PinIcon,
              disabled: false,
              message: AppMessage.ClickedPin({ group: menuGroup.id, pinned: !menuGroup.pinned }),
            },
            ...(menuGroup.pinned
              ? []
              : [
                  {
                    value: "group",
                    label: menuGroup.collection ? "Edit group…" : "Add to group…",
                    icon: Layers01Icon,
                    disabled: false,
                    message: AppMessage.OpenedGrouping({
                      group: menuGroup.id,
                      edit: Boolean(menuGroup.collection),
                    }),
                  },
                ]),
            {
              value: "move",
              label: "Move to workspace…",
              icon: FolderMoveToIcon,
              disabled: false,
              message: AppMessage.ClickedMoveTab({ group: menuGroup.id }),
            },
            ...(space.phone
              ? []
              : (["right", "bottom"] as const).map((side) => ({
                  value: `split-${side}`,
                  label: side === "right" ? "Split right" : "Split below",
                  icon: side === "right" ? Layout2ColumnIcon : Layout2RowIcon,
                  separatorBefore: side === "right",
                  disabled: typeof splitOf(set, space, menuGroup.focus, side) === "string",
                  message: AppMessage.ClickedSplit({ pane: menuGroup.focus, side }),
                }))),
            ...(Workspace.isSplit(menuGroup)
              ? [
                  {
                    value: "unsplit",
                    label: "Separate into tabs",
                    icon: Unlink02Icon,
                    separatorBefore: space.phone,
                    disabled: false,
                    message: AppMessage.ClickedUnsplit({ group: menuGroup.id }),
                  },
                ]
              : []),
            {
              value: "close",
              label: `${closeTitle} tab`,
              icon: closeIcon,
              disabled: false,
              separatorBefore: true,
              message: closeOf(menuGroup),
            },
            {
              value: "close-others",
              label: "Close others",
              icon: Layers01Icon,
              disabled: Workspace.closeGroup(set, menuGroup.id, "others") === set,
              message: AppMessage.ClickedCloseGroup({ group: menuGroup.id, scope: "others" }),
            },
            {
              value: "close-right",
              label: "Close to right",
              icon: ArrowRightFromLineIcon,
              disabled: Workspace.closeGroup(set, menuGroup.id, "right") === set,
              message: AppMessage.ClickedCloseGroup({ group: menuGroup.id, scope: "right" }),
            },
            ...(latest
              ? [
                  {
                    value: "reopen",
                    label: latest.batch ? "Reopen closed group" : "Reopen closed tab",
                    icon: HistoryIcon,
                    disabled: panesNeeded(set, latest) > free,
                    separatorBefore: true,
                    message: pick(latest.group.id),
                  },
                ]
              : []),
          ];
  const allTabs = `All tabs (${set.groups.length})`;
  const tabInfo = (group: Workspace.Group<SitePane>) => ({
    id: group.id,
    name: group.name,
    collection: group.collection,
    mark: !Workspace.isSplit(group) && mark(group.columns[0][0]),
    pages: Workspace.panesOf(group).map((pane) => ({ id: pane.id, label: labelOf(pane.section) })),
  });

  // Keep the drop marker at the pin boundary when dragging across it.
  const hint = model.stripHint;
  const moving = set.groups.find((group) => group.id === dragging?.group);
  const beside = set.groups.find((group) => group.id === hint?.group);
  const boundary =
    beside && Boolean(moving?.pinned) !== Boolean(beside.pinned)
      ? set.groups.findLast((group) => group.pinned)
      : undefined;

  return ChromeTabs(h, {
    active: set.active,
    trailing:
      space.phone || Workspace.isSplit(Workspace.activeGroup(set))
        ? []
        : [splitButton(Workspace.activePane(set))],
    entries: set.groups.map((group) => ({
      ...tabInfo(group),
      collection: group.collection && {
        ...group.collection,
        color:
          model.grouping?.editing === group.collection.name
            ? model.grouping.color
            : group.collection.color,
        label: `${group.collection.collapsed ? "Expand" : "Collapse"} ${group.collection.name}`,
        onToggle: AppMessage.ChangedCollection({
          name: group.collection.name,
          next: { ...group.collection, collapsed: !group.collection.collapsed },
        }),
      },
      focus: group.focus,
      panel: () => groupView(group),
      onClose: closeOf(group),
      pin: group.pinned
        ? {
            label: "Pinned",
            unpin: `Unpin ${group.name ?? labelOfGroup(group)}`,
            onUnpin: AppMessage.ClickedPin({ group: group.id, pinned: false }),
          }
        : undefined,
    })),
    stageMount: Stage().pipe(Mount.map((size) => AppMessage.MeasuredStage({ space: size }))),
    labels: {
      tabs: "Tabs",
      locked: "Locked",
      unsplit: (label) => `Split ${label} into tabs`,
      close: (label) => `${closeTitle} ${label}`,
      closeNamed: (name) => `${closeTitle} ${name}`,
      closeTitle,
      closeIcon,
    },
    onSelect: (id) => AppMessage.SelectedGroup({ id }),
    onFocus: (id) => AppMessage.FocusedPane({ id }),
    onUnsplit: (group) => AppMessage.ClickedUnsplit({ group }),
    menu: {
      target: model.tabMenu,
      items: tabMenu,
      showKeys: false,
      onOpen: (group, fromKeyboard) => AppMessage.OpenedTabMenu({ group, fromKeyboard }),
      onOpenCollection: (group) =>
        AppMessage.OpenedTabMenu({ group, whole: true, fromKeyboard: false }),
      onClose: AppMessage.ClosedTabMenu(),
    },
    rename: {
      label: "Tab name",
      editing: model.renaming,
      maxLength: Workspace.defaults.maxName,
      onInput: (text) => AppMessage.TypedName({ text }),
      onSave: (refocus) => AppMessage.SavedName({ refocus }),
      onCancel: AppMessage.CanceledRename(),
    },
    drag: {
      types: dragTypes,
      dragging,
      collection: {
        type: dragTypes.collection,
        description: "Drag the group to reorder or move to a workspace. Alt+Shift+←/→ to reorder.",
        onStart: (group) =>
          AppMessage.StartedDrag({ dragging: { group, whole: true, tab: null, section: null } }),
        onPlace: (name, beside, after) => AppMessage.PlacedCollection({ name, beside, after }),
      },
      sectionDrop: typeof dragging?.section === "string" && !space.phone,
      hint: boundary ? { group: boundary.id, after: true } : hint,
      onStart: (group, tab) => AppMessage.StartedDrag({ dragging: { group, tab, section: null } }),
      onEnd: AppMessage.EndedDrag(),
      onHover: (group, after) => AppMessage.HoveredGroup({ group, after }),
      onLeave: (group) => AppMessage.LeftGroup({ group }),
      onDrop: (drop) => AppMessage.DroppedOnStrip(drop),
    },
    newTab: {
      label: "New tab",
      title: "New tab",
      disabled: free <= 0,
      message: AppMessage.ClickedNewTab(),
    },
    list: {
      label: allTabs,
      title: allTabs,
      open: model.tabQuery !== null,
      initialFocus: !space.phone,
      collectionActions: (name) => `Manage ${name} group`,
      footer:
        space.phone && model.others[0]
          ? h.button
              .class("workspace-new min-h-11 order-2")
              .attr("type", "button")
              .on("click", AppMessage.Navigated({ href: "workspace:previous", isNewTab: false }))
              .children(
                Icon(h, Layers01Icon, "ui-icon-sm"),
                h.span.class("truncate").children(`Switch to ${model.others[0].name}`),
              )
          : undefined,
      recent: {
        label: "Recently closed",
        reopen: (name) => `Reopen ${name}`,
        entries:
          model.tabQuery === null
            ? []
            : model.recent.map((entry) => {
                const { group, batch } = entry;
                const members = closedTabs(entry);
                const needed = panesNeeded(set, entry) - free;
                return {
                  ...tabInfo(group),
                  ...(batch && {
                    name: `${group.collection?.name} · ${members.length} ${members.length === 1 ? "tab" : "tabs"}`,
                    detail: members.map((g) => g.name ?? labelOfGroup(g)).join(" · "),
                    mark: Icon(h, Layers01Icon, "ui-icon-sm"),
                    pages: [],
                  }),
                  unavailable:
                    needed > 0
                      ? `Close ${needed} ${needed === 1 ? "pane" : "panes"} to reopen`
                      : undefined,
                };
              }),
      },
      search:
        model.tabQuery === null
          ? undefined
          : {
              label: "Search tabs",
              clear: "Clear search",
              empty: "No matching tabs",
              query: model.tabQuery,
              matches: new Set(
                listedTabs(set, model.tabQuery, model.recent).map((group) => group.id),
              ),
              onInput: (query) => AppMessage.FilteredTabs({ query }),
            },
      onOpen: AppMessage.OpenedTabList(),
      onClose: AppMessage.ClosedTabList(),
      onPick: pick,
      onMove: (from, key) => AppMessage.MovedInTabList({ from, key }),
    },
  });
};

/** Opens a section in a tab of its own, after the tab on screen, and puts it on screen. */
const openTab = (set: Tabs, section: string | null) => Workspace.open(set, paneOf(section));

const AppDef = Html.component({
  name: "BrandingApp",
  props: Schema.Struct({
    theme: ThemeMode,
    isRailCollapsed: Schema.Boolean,
    ...Workspaces.fields,
    storage: StorageMode,
  }),
  model: AppModel,
  message: AppMessage,
});

const update = AppDef.update({
  ToggledRail: ($, { fromHeader }) => {
    const isCollapsed = !$.model.isRailCollapsed;
    return $.evolve({
      isRailCollapsed: isCollapsed,
      isRailSettling: fromHeader && isCollapsed,
    }).run(SaveRail.make({ isCollapsed }));
  },
  LeftRail: ($) => $.evolve({ isRailSettling: false }),
  RequestedOpenDrawer: ($) => $.evolve({ isDrawerOpen: true }),
  RequestedCloseDrawer: ($) => $.evolve({ isDrawerOpen: false }),
  ClickedTheme: ($) => {
    const mode = nextThemeMode($.model.theme);
    return $.evolve({ theme: mode }).run(SaveTheme.make({ mode }));
  },
  RequestedOpenMenu: ($) => $.evolve({ isMenuOpen: true }),
  RequestedCloseMenu: ($) => $.evolve({ isMenuOpen: false }),
  PickedTheme: ($, { mode }) => $.evolve({ theme: mode }).run(SaveTheme.make({ mode })),
  ChangedSystemTheme: ($) =>
    $.model.theme === "system" ? $.run(RepaintSystemTheme.make({})) : $.model,
  RequestedOpenPalette: ($) => $.evolve({ isPaletteOpen: true, paletteQuery: "" }),
  RequestedClosePalette: ($) => $.evolve({ isPaletteOpen: false }),
  SearchedHeader: ($, { query }) => $.evolve({ headerQuery: query }),
  SearchedPalette: ($, { query }) => $.evolve({ paletteQuery: query }),
  RequestedOpenSettings: ($) => $.evolve({ settings: $.model.settings ?? "appearance" }),
  RequestedCloseSettings: ($) => $.evolve({ settings: null }),
  SelectedSettings: ($, { section: picked }) => $.evolve({ settings: picked }),
  ToggledRestore: ($) => $.evolve({ storage: $.model.storage === "on" ? "off" : "on" }),
  ChangedStorage: ($, { storage }) => $.evolve({ storage }),
  DismissedUndo: ($) => $.evolve({ undo: null }),
  UndidGroupChange: ($) => {
    const { undo, name, workspaceRevision, set } = $.model;
    return undo
      ? $.evolve({
          ...undo,
          ...idleTabs,
          workspaceRevision: workspaceRevision + Number(name !== undo.name),
        }).run(
          ...follow(set, undo.set),
          HtmlCommand.focus(StripTab.at(undo.set.active), () => Component.noop),
        )
      : $.model;
  },
  ChangedWorkspaces: ($, { workspaces, switching }) =>
    switching
      ? $.evolve({
          ...workspaces,
          ...idleTabs,
          workspaceRevision: $.model.workspaceRevision + 1,
        }).run(
          ...follow($.model.set, workspaces.set),
          ...($.model.movingTab === null && !$.model.workspaceHint
            ? []
            : [HtmlCommand.focus(StripTab.at(workspaces.set.active), () => Component.noop)]),
        )
      : $.evolve(workspaces),
  // A different window may move a tab into or out of this layout. Keep this window's
  // selection if it survives, but never write the old strip back over the move.
  ReceivedWorkspaces: ($, { text }) => {
    if ($.model.storage !== "on") {
      return $.model;
    }
    if (text === "off") {
      return $.evolve({ storage: "off" });
    }
    const saved = Option.getOrUndefined(decodeWorkspaces(text));
    if (!saved) {
      return $.model;
    }
    const all = inRecentOrder(saved);
    const current = all.find((entry) => entry.name === $.model.name);
    if (!current) {
      return $.evolve({
        ...saved,
        ...idleTabs,
        workspaceRevision: $.model.workspaceRevision + 1,
      }).run(...follow($.model.set, saved.set));
    }
    const others = all.filter((entry) => entry !== current);
    const { set } = $.model;
    if (
      current.set.groups.length === set.groups.length &&
      current.set.groups.every(
        (group, i) =>
          group.id === set.groups[i]?.id &&
          group.pinned === set.groups[i]?.pinned &&
          group.collection?.name === set.groups[i]?.collection?.name &&
          group.collection?.collapsed === set.groups[i]?.collection?.collapsed &&
          group.collection?.color === set.groups[i]?.collection?.color,
      )
    ) {
      return $.evolve({ others });
    }
    const next = Workspace.select(current.set, set.active);
    return $.evolve({ ...idleTabs, set: next, recent: current.recent, others }).run(
      ...follow(set, next),
    );
  },
  // A pick closes the palette and the drawer, then runs its action or goes to its href: a
  // section in the focused pane, or in a new tab when asked.
  Navigated: ($, { href, isNewTab }) => {
    const closed = $.evolve({ isPaletteOpen: false, isDrawerOpen: false });
    if (href.startsWith("workspace:")) {
      const all = inRecentOrder($.model);
      const target =
        href === "workspace:previous"
          ? all[1]
          : all.find(
              ({ name, set }) =>
                workspaceHref(name) === href ||
                set.groups.some((tab) => workspaceHref(name, tab.id) === href),
            );
      if (!target || $.model.settings || $.model.dragging) {
        return $.model;
      }
      const tab = target.set.groups.find(({ id }) => workspaceHref(target.name, id) === href);
      if (tab && isNewTab) {
        const next = openTab($.model.set, Workspace.focusedOf(tab).section);
        return closed.evolve({ set: next }).run(...follow($.model.set, next));
      }
      const set = tab ? Workspace.select(target.set, tab.id) : target.set;
      const switching = target.name !== $.model.name;
      return closed
        .evolve({
          ...idleTabs,
          ...target,
          set,
          others: switching ? all.filter((entry) => entry !== target) : $.model.others,
          workspaceRevision: $.model.workspaceRevision + Number(switching),
        })
        .run(
          ...follow($.model.set, set),
          HtmlCommand.focus(StripTab.at(set.active), () => Component.noop),
        );
    }
    if (href === actions.theme) {
      const mode = nextThemeMode($.model.theme);
      return closed.evolve({ theme: mode }).run(SaveTheme.make({ mode }));
    }
    if (href === actions.settings) {
      return closed.evolve({ settings: "appearance" });
    }
    if (href === actions.rail) {
      const isCollapsed = !$.model.isRailCollapsed;
      return closed
        .evolve({ isRailCollapsed: isCollapsed, isRailSettling: false })
        .run(SaveRail.make({ isCollapsed }));
    }
    if (!href.startsWith("/")) {
      return closed.run(GoTo.make({ href, isNewTab }));
    }
    const { set } = $.model;
    const section = sectionOf(href.slice(1));
    if (isNewTab) {
      const next = openTab(set, section);
      return closed.evolve({ set: next }).run(...follow(set, next));
    }
    const next = showIn(set, section);
    return next === set || Workspace.activePane(set).section === section
      ? closed
      : closed
          .evolve({ set: next })
          .run(...follow(set, next), ScrollPaneTop.make({ pane: Workspace.activePane(set).id }));
  },
  // Back, Forward or an old `#hash` link: the focused pane shows its section, and the address
  // becomes the section's path.
  ChangedAddress: ($, { section }) => {
    const { set } = $.model;
    if (Workspace.activePane(set).section === section) {
      return $.run(ShowSection.make({ section }));
    }
    const pane = Workspace.activePane(set).id;
    return $.evolve({ set: showIn(set, section) }).run(
      ShowSection.make({ section }),
      ScrollPaneTop.make({ pane }),
    );
  },
  // A heading opens its section in a new tab, unless its pane shows that section alone.
  ClickedHeading: ($, { pane, section }) => {
    const { set } = $.model;
    const shown = Workspace.panesOf(
      Workspace.groupOf(set, pane) ?? Workspace.activeGroup(set),
    ).find((each) => each.id === pane)?.section;
    if (shown === section) {
      return $.model;
    }
    const next = openTab(set, section);
    return $.evolve({ set: next }).run(...follow(set, next));
  },
  SelectedGroup: ($, { id }) => {
    const next = Workspace.select($.model.set, id);
    return $.evolve({ set: next }).run(...follow($.model.set, next));
  },
  FocusedPane: ($, { id }) => {
    const { set } = $.model;
    if (Workspace.activePane(set).id === id) {
      return $.model;
    }
    const next = Workspace.focus(set, id);
    return $.evolve({ set: next }).run(...follow(set, next));
  },
  ClickedNewTab: ($) => {
    const next = openTab($.model.set, null);
    return $.evolve({ set: next }).run(...follow($.model.set, next));
  },
  ClickedSplit: ($, { pane, side }) => {
    const next = splitOf($.model.set, $.model.space, pane, side);
    return typeof next === "string"
      ? $.model
      : $.evolve({ set: next }).run(...follow($.model.set, next));
  },
  ClickedClose: ($, { pane }) => {
    const { set } = $.model;
    const next = Workspace.close(set, pane);
    return $.evolve({ set: next }).run(...follow(set, next));
  },
  ClickedCloseGroup: ($, { group, scope }) => {
    const { set, tabQuery } = $.model;
    // The final tab stays open. Reset its name and scroll each pane back to the top.
    if (scope === "single" && set.groups.length === 1 && set.groups[0].id === group) {
      return $.evolve({
        set: Workspace.rename(set, group, ""),
        renaming: null,
        tabQuery: null,
      }).run(
        ...Workspace.panesOf(set.groups[0]).map((pane) => ScrollPaneTop.make({ pane: pane.id })),
      );
    }
    const next = Workspace.closeGroup(set, group, scope);
    const layout = afterClose($.model, next);
    if (tabQuery !== null) {
      const at = listedTabs(set, tabQuery).findIndex((entry) => entry.id === group);
      const remaining = listedTabs(next, tabQuery);
      const neighbor = remaining[at] ?? remaining.at(-1);
      const focus = neighbor
        ? HtmlCommand.focus(TabListPick.at(neighbor.id), () => Component.noop)
        : HtmlCommand.focus(TabListSearch, () => Component.noop);
      return $.evolve(layout).run(...follow(set, next), focus);
    }
    return $.evolve(layout).run(...follow(set, next));
  },
  ClickedSeparate: ($, { pane }) => {
    const next = Workspace.separate($.model.set, pane);
    return $.evolve({ set: next }).run(...follow($.model.set, next));
  },
  ClickedUnsplit: ($, { group }) => {
    const next = Workspace.unsplit($.model.set, group);
    return $.evolve({ set: next }).run(...follow($.model.set, next));
  },
  ClickedDuplicate: ($, { group }) => {
    const next = Workspace.duplicate($.model.set, group);
    return $.evolve({ set: next }).run(...follow($.model.set, next));
  },
  ClickedPin: ($, { group, pinned }) => {
    const next = $.evolve({ set: Workspace.setPinned($.model.set, group, pinned) });
    return $.model.tabQuery === null
      ? next
      : next.run(HtmlCommand.focus(TabListPick.at(group), () => Component.noop));
  },
  ClosedCollection: ($, { name }) => {
    const layout = closeCollection($.model, name);
    return $.evolve({ ...layout, tabMenu: null }).run(
      ...follow($.model.set, layout.set),
      HtmlCommand.focus(StripTab.at(layout.set.active), () => Component.noop),
    );
  },
  AddedToCollection: ($, { name }) => {
    const opened = openTab($.model.set, null);
    if (opened === $.model.set) {
      return $.model;
    }
    const set = Workspace.setCollection(opened, opened.active, name);
    return $.evolve({ set, tabMenu: null }).run(
      ...follow($.model.set, set),
      HtmlCommand.focus(StripTab.at(set.active), () => Component.noop),
    );
  },
  OpenedGrouping: ($, { group, edit, whole }) => {
    const { groups } = $.model.set;
    const current = edit ? groups.find((entry) => entry.id === group)?.collection : undefined;
    const used = new Set(
      groups.flatMap(({ collection }) => (collection ? [collection.color ?? "plum"] : [])),
    );
    const color = current
      ? (current.color ?? "plum")
      : (Workspace.CollectionColor.literals.find((value) => !used.has(value)) ?? "plum");
    const opened = $.evolve({
      tabMenu: null,
      grouping: { group, whole, editing: current?.name ?? null, draft: current?.name ?? "", color },
    });
    return $.model.grouping
      ? opened.run(
          HtmlCommand.focus(CollectionName, () => Component.noop),
          HtmlCommand.select(CollectionName, () => Component.noop),
        )
      : opened;
  },
  TypedCollection: ($, { draft }) =>
    $.model.grouping ? $.evolve({ grouping: { ...$.model.grouping, draft } }) : $.model,
  PickedCollectionColor: ($, { color }) =>
    $.model.grouping ? $.evolve({ grouping: { ...$.model.grouping, color } }) : $.model,
  ClosedGrouping: ($) =>
    $.evolve({ grouping: null }).run(
      HtmlCommand.focus(StripTab.at($.model.set.active), () => Component.noop),
    ),
  JoinedCollection: ($, { name }) => {
    const { grouping, set } = $.model;
    if (!grouping || name === "") {
      return $.model;
    }
    return $.evolve({
      grouping: null,
      set: Workspace.setCollection(set, grouping.group, name ?? undefined, grouping.color),
    }).run(HtmlCommand.focus(StripTab.at(set.active), () => Component.noop));
  },
  ChangedCollection: ($, { name, next }) => {
    const { set, recent, grouping } = $.model;
    const collection = next ?? undefined;
    const updated = Workspace.updateCollection(set, name, collection);
    if (updated === set) {
      return $.model;
    }
    const changed = $.evolve({
      grouping: null,
      set: updated,
      recent: recent.map((entry) =>
        !entry.batch && entry.group.collection?.name === name
          ? { ...entry, group: { ...entry.group, collection } }
          : entry,
      ),
    });
    return grouping
      ? changed.run(HtmlCommand.focus(StripTab.at(set.active), () => Component.noop))
      : changed;
  },
  PlacedCollection: ($, { name, beside, after }) =>
    $.evolve({
      ...dragEnded,
      set: Workspace.placeCollection($.model.set, name, { beside, after }),
    }),
  ClickedMoveTab: ($, { group, whole }) =>
    $.evolve({ ...dragEnded, movingTab: { group, whole }, grouping: null, tabMenu: null }),
  CanceledMoveTab: ($) =>
    $.evolve({ movingTab: null }).run(
      HtmlCommand.focus(StripTab.at($.model.set.active), () => Component.noop),
    ),
  OpenedTabMenu: ($, tabMenu) => $.evolve({ tabMenu, tabQuery: null }),
  // Opened from the keyboard, the menu can't put the focus back itself: it goes to the tab on
  // screen, unless a Rename put it in the name field.
  ClosedTabMenu: ($) => {
    const closed = $.evolve({ tabMenu: null });
    return $.model.tabMenu?.fromKeyboard === true && $.model.renaming === null
      ? closed.run(HtmlCommand.focus(StripTab.at($.model.set.active), () => Component.noop))
      : closed;
  },
  ClickedRename: ($, { group, label }) => {
    const found = $.model.set.groups.find((each) => each.id === group);
    return found === undefined
      ? $.model
      : $.evolve({ renaming: { group, label, draft: found.name ?? label } });
  },
  TypedName: ($, { text }) =>
    $.model.renaming === null
      ? $.model
      : $.evolve({ renaming: { ...$.model.renaming, draft: text } }),
  // The panes' own label, left as it was, keeps the tab unnamed, so it follows its sections.
  SavedName: ($, { refocus }) => {
    const { renaming } = $.model;
    if (renaming === null) {
      return $.model;
    }
    const draft = renaming.draft.trim() === renaming.label ? "" : renaming.draft;
    const saved = $.evolve({
      set: Workspace.rename($.model.set, renaming.group, draft),
      renaming: null,
    });
    return refocus
      ? saved.run(HtmlCommand.focus(StripTab.at(renaming.group), () => Component.noop))
      : saved;
  },
  CanceledRename: ($) =>
    $.model.renaming === null
      ? $.model
      : $.evolve({ renaming: null }).run(
          HtmlCommand.focus(StripTab.at($.model.renaming.group), () => Component.noop),
        ),
  OpenedTabList: ($) => $.evolve({ tabQuery: "" }),
  ClosedTabList: ($) => $.evolve({ tabQuery: null }),
  FilteredTabs: ($, { query }) =>
    query === ""
      ? $.evolve({ tabQuery: query }).run(HtmlCommand.focus(TabListSearch, () => Component.noop))
      : $.evolve({ tabQuery: query }),
  PickedFromTabList: ($, { group }) => {
    const { set, recent } = $.model;
    const closed = recent.find((entry) => entry.group.id === group);
    const next = closed ? reopenClosed(set, closed) : Workspace.select(set, group);
    return next === set
      ? $.model
      : $.evolve({
          set: next,
          recent: closed ? recent.filter((entry) => entry !== closed) : recent,
          tabQuery: null,
        }).run(...follow(set, next));
  },
  MovedInTabList: ($, { from, key }) => {
    const groups = listedTabs($.model.set, $.model.tabQuery ?? "", $.model.recent);
    const to = ListNavigation.target(key, { at: from, last: groups.length - 1 });
    const group = to === undefined ? undefined : groups[to];
    return group === undefined
      ? $.model
      : $.run(HtmlCommand.focus(TabListPick.at(group.id), () => Component.noop));
  },
  StartedDrag: ($, { dragging }) => $.evolve({ dragging }),
  EndedDrag: ($) => $.evolve(dragEnded),
  HoveredWorkspaces: ($) => $.evolve({ workspaceHint: true, paneHint: null, stripHint: null }),
  LeftWorkspaces: ($) => $.evolve({ workspaceHint: false }),
  HoveredPane: ($, { target, side, span }) => {
    const was = $.model.paneHint;
    return was?.target === target && was.side === side && was.span === span
      ? $.model
      : $.evolve({ paneHint: { target, side, span } });
  },
  LeftPane: ($, { target }) =>
    $.model.paneHint?.target === target ? $.evolve({ paneHint: null }) : $.model,
  DroppedOnPane: ($, drop) => {
    const next = planDrop($.model.set, $.model.space, drop);
    return typeof next === "string"
      ? $.evolve(dragEnded)
      : $.evolve({ ...dragEnded, set: next }).run(...follow($.model.set, next));
  },
  HoveredGroup: ($, { group, after }) => {
    const was = $.model.stripHint;
    return was?.group === group && was.after === after
      ? $.model
      : $.evolve({ stripHint: { group, after } });
  },
  LeftGroup: ($, { group }) =>
    $.model.stripHint?.group === group ? $.evolve({ stripHint: null }) : $.model,
  // A tab moves in the strip, a pane out of a split gets a tab of its own there, and a sidebar
  // entry opens in a new tab there; dropped on the strip itself or on +, at its end.
  DroppedOnStrip: ($, { beside, after, tab, group, section }) => {
    const { set } = $.model;
    const place = { beside, after };
    let next = set;
    if (group !== null) {
      next = Workspace.placeGroup(set, group, place);
    } else if (tab !== null) {
      next = Workspace.focus(Workspace.separate(set, tab, place), tab);
    } else if (section !== null) {
      const opened = openTab(set, sectionOf(section));
      next = opened === set ? set : Workspace.placeGroup(opened, opened.active, place);
    }
    return $.evolve({ ...dragEnded, set: next }).run(...follow(set, next));
  },
  // Dragging a divider: measure its two sides once, then split their joint weight by where
  // the pointer is.
  MeasuredStage: ($, { space }) => $.evolve({ space, resizing: null }),
  PressedDivider: ($, { group, divider, at }) =>
    $.evolve({
      resizing: {
        group,
        divider,
        start: at,
        initial: splitSizes(Workspace.activeGroup($.model.set), $.model.space),
      },
    }),
  MovedDivider: ($, { at }) => {
    const { resizing, set } = $.model;
    if (resizing === null) {
      return $.model;
    }
    const share = dividerShare(Workspace.activeGroup(set), resizing, at);
    return $.evolve({
      set: Workspace.resize(set, resizing.group, resizing.divider, share, resizing.initial),
    });
  },
  ReleasedDivider: ($) => ($.model.resizing === null ? $.model : $.evolve({ resizing: null })),
  ResizedPanes: ($, { group, divider, share }) =>
    $.evolve({
      set: Workspace.resize(
        $.model.set,
        group,
        divider,
        share,
        splitSizes(Workspace.activeGroup($.model.set), $.model.space),
      ),
    }),
});

const Branding = AppDef.make({
  init: ($) => {
    const initial = $.set({
      ...$.props,
      undo: null,
      workspaceRevision: 0,
      isRailSettling: false,
      isDrawerOpen: false,
      isPaletteOpen: false,
      headerQuery: "",
      paletteQuery: "",
      isMenuOpen: false,
      settings: null,
      space: { width: 0, height: 0, phone: false },
      ...idleTabs,
    });
    const { name, set, recent, others, storage } = $.props;
    return storage === "on"
      ? initial.run(SaveWorkspace.make({ name, set, recent, others, storage, toggled: false }))
      : initial;
  },
  update: ($, message) => {
    const step = $.combine(update);
    const { name, set, recent, others, storage, resizing } = step.model;
    const toggled = message._tag === "ToggledRestore";
    // Save a drag once, when the divider is released, not on every pointer move.
    const changed =
      message._tag === "ChangedWorkspaces" ||
      set !== $.model.set ||
      recent !== $.model.recent ||
      $.model.resizing !== null;
    const before = $.model;
    const move = before.movingTab ?? (before.workspaceHint ? before.dragging : null);
    const moved =
      message._tag === "ChangedWorkspaces" && message.switching && move?.whole
        ? before.set.groups.find(({ id }) => id === move.group)?.collection?.name
        : undefined;
    const title = moved
      ? `Moved ${moved} to ${name}`
      : message._tag === "ClosedCollection" && set !== before.set
        ? `Closed ${message.name}`
        : null;
    // One inverse for both layouts, valid only until the next local or external edit.
    const undo = title
      ? { name: before.name, set: before.set, others: before.others, recent: before.recent }
      : null;
    const updated =
      undo || (before.undo && (changed || message._tag === "ReceivedWorkspaces"))
        ? step.evolve({ undo }).run(UndoToast.make({ title }))
        : step;
    if (message._tag === "ReceivedWorkspaces") {
      return updated;
    }
    const animate =
      set !== before.set &&
      (message._tag === "PlacedCollection" ||
        message._tag === "ChangedCollection" ||
        (message._tag === "DroppedOnStrip" && message.group !== null));
    const saved =
      toggled || (storage === "on" && !resizing && changed)
        ? updated.run(SaveWorkspace.make({ name, set, recent, others, storage, toggled }))
        : updated;
    return animate ? saved.viewTransition(["tab-strip"]) : saved;
  },
  subscriptions: ({ model }) => [
    // The pointer leaves the trigger before it reaches the popup. Keep the picker open
    // across the header gap and between rows, but yield when it returns to the page.
    model.workspaceHint &&
      Subscription.make(
        "workspace-drag",
        Stream.suspend(() => Stream.fromEventListener<DragEvent>(window, "dragenter")).pipe(
          Stream.filter(
            (event) =>
              event.target instanceof Element &&
              !event.target.closest(".ui-frame-header, .workspace-list"),
          ),
          Stream.map(() => AppMessage.LeftWorkspaces()),
        ),
      ),
    model.storage === "on" &&
      Subscription.make(
        "workspaces",
        Stream.suspend(() => Stream.fromEventListener<StorageEvent>(window, "storage")).pipe(
          Stream.filter((event) => event.key === workspaceKey),
          Stream.map((event) => AppMessage.ReceivedWorkspaces({ text: event.newValue ?? "off" })),
        ),
      ),
    model.theme === "system" &&
      Subscription.make("system-theme", model.theme, () =>
        systemThemeChanges.pipe(Stream.map(() => AppMessage.ChangedSystemTheme())),
      ),
    Subscription.make(
      "shortcuts",
      Hotkeys.stream<AppMessage>({
        bindings: [
          { keys: RAIL_SHORTCUT, mapEvent: () => AppMessage.ToggledRail({ fromHeader: false }) },
          ...Hotkeys.commandBindings("J", () =>
            AppMessage.Navigated({ href: "workspace:previous", isNewTab: false }),
          ),
        ],
      }),
    ),
    Subscription.make(
      "address",
      Stream.suspend(() => Stream.fromEventListener(window, "popstate")).pipe(
        Stream.map(() => AppMessage.ChangedAddress({ section: sectionOfAddress(window.location) })),
      ),
    ),
  ],
  view: (h, model) =>
    Toasts(h, {
      label: "Notifications",
      closeLabel: "Close",
      action: ({ id }) =>
        id === undoId && model.undo
          ? { label: "Undo", icon: Undo02Icon, message: AppMessage.UndidGroupChange() }
          : undefined,
      onDismiss: (id) => (id === undoId ? AppMessage.DismissedUndo() : undefined),
      children: h.div.class("min-h-dvh md:grid md:grid-cols-[auto_minmax(0,1fr)]").children(
        ToasterRelay(h, {}),
        sidebarView(h, model),
        Frame(h, {
          title: WorkspaceSwitcher(h, {
            props: {
              spaces: {
                name: model.name,
                set: model.set,
                recent: model.recent,
                others: model.others,
              },
              saving: model.storage === "on",
              dragType: model.dragging?.group
                ? model.dragging.whole
                  ? dragTypes.collection
                  : dragTypes.group
                : null,
              moving:
                model.workspaceHint && model.dragging?.group
                  ? { group: model.dragging.group, whole: model.dragging.whole }
                  : model.movingTab,
            },
            onEmit: {
              Hovered: () => AppMessage.HoveredWorkspaces(),
              Dropped: ({ group }) =>
                AppMessage.ClickedMoveTab({ group, whole: model.dragging?.whole }),
              CanceledMove: () => AppMessage.CanceledMoveTab(),
              Changed: ({ workspaces, switching }) =>
                AppMessage.ChangedWorkspaces({ workspaces, switching }),
            },
          }),
          menuLabel: "Open sections",
          onOpenNavigation: AppMessage.RequestedOpenDrawer(),
          search: search(h, model),
          // Pane ids are local to a workspace. Never carry demo state across matching ids.
          content: h.div
            .key(String(model.workspaceRevision))
            .class("ui-contents")
            .attr("data-switched", model.workspaceRevision ? "" : undefined)
            .children(tabsView(h, model)),
        }),
        groupingView(h, model),
        palette(h, model),
        settingsWindow(h, model),
      ),
    }),
});

export const App = Component.provide(Branding, Layer.provideMerge(UndoToast.layer, Toaster.layer));
