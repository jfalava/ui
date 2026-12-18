import ComputerIcon from "@hugeicons/core-free-icons/ComputerIcon";
import GithubIcon from "@hugeicons/core-free-icons/GithubIcon";
import Home01Icon from "@hugeicons/core-free-icons/Home01Icon";
import Moon02Icon from "@hugeicons/core-free-icons/Moon02Icon";
import PaintBoardIcon from "@hugeicons/core-free-icons/PaintBoardIcon";
import Settings01Icon from "@hugeicons/core-free-icons/Settings01Icon";
import Sun03Icon from "@hugeicons/core-free-icons/Sun03Icon";
import LayoutLeftIcon from "@hugeicons/core-free-icons/LayoutLeftIcon";
import { Segmented } from "@jfalava/ui-effect-ui/folio";
import { Frame } from "@jfalava/ui-effect-ui/frame";
import * as Hotkeys from "@jfalava/ui-effect-ui/hotkeys";
import type { IconData } from "@jfalava/ui-effect-ui/icon";
import {
  MenuCheck,
  MenuLabel,
  MenuNote,
  MenuSeparator,
  SidebarMenu,
  ThemeModeSegments,
} from "@jfalava/ui-effect-ui/menu";
import { Omnibar } from "@jfalava/ui-effect-ui/omnibar";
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
import { Toasts } from "@jfalava/ui-effect-ui/toast";
import { Effect, Schema, Stream } from "effect";
import { Command, Component, Subscription, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { cardsSection, packagesSection, terminalSection } from "./beyond.ts";
import { colorsSection, layoutSection, typographySection } from "./brand.ts";
import { ControlsDemo } from "./demos/ControlsDemo.ts";
import { FolioDemo } from "./demos/FolioDemo.ts";
import { LedgerDemo } from "./demos/LedgerDemo.ts";
import { OmnibarDemo } from "./demos/OmnibarDemo.ts";
import { ToastDemo } from "./demos/ToastDemo.ts";
import { VellumDemo } from "./demos/VellumDemo.ts";
import { GoTo } from "./navigate.ts";
import { row, section, specimen } from "./parts.ts";
import { actions, searchIndex, sectionGroups } from "./sections.ts";

/**
 * The page's root: the chrome (colour mode, the Sidebar's rail and drawer, the palette and the
 * settings window) and every section beside the Sidebar, in a Frame.
 */

const SOURCE_HREF = "https://github.com/jfalava/ui";
const RAIL_SHORTCUT = "Mod+B";

const themeLabels: Record<ThemeMode, string> = { light: "Light", dark: "Dark", system: "System" };
const themeIcons: Record<ThemeMode, IconData> = {
  light: Sun03Icon,
  dark: Moon02Icon,
  system: ComputerIcon,
};

const SettingsSection = Schema.Literals(["appearance", "sidebar"]);
type SettingsSection = typeof SettingsSection.Type;

export const AppMessage = UiSchema.TaggedEnum({
  ToggledRail: {},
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
  RequestedOpenSettings: {},
  RequestedCloseSettings: {},
  SelectedSettings: { section: SettingsSection },
  Navigated: { href: Schema.String, isNewTab: Schema.Boolean },
});
export type AppMessage = typeof AppMessage.Type;

const AppModel = Schema.Struct({
  theme: ThemeMode,
  isRailCollapsed: Schema.Boolean,
  /** The rail was just collapsed under the pointer; it opens on hover again once left. */
  isRailSettling: Schema.Boolean,
  isDrawerOpen: Schema.Boolean,
  isPaletteOpen: Schema.Boolean,
  /** The Sidebar footer's Appearance menu. */
  isMenuOpen: Schema.Boolean,
  settings: Schema.NullOr(SettingsSection),
});
type AppModel = typeof AppModel.Type;

// COMMANDS: browser state outside the Model, which none of them report back.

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

// VIEW

const sidebarView = (h: Html.H<AppMessage>, model: AppModel) => {
  // A link picked in the phones' drawer puts the drawer away, as the jump happens.
  const link = (href: string, label: string, icon: IconData) =>
    h.a
      .attr("href", href)
      .on("click", AppMessage.RequestedCloseDrawer())
      .children(SidebarLabel(h, icon, label));
  return Sidebar(h, {
    brand: h.a
      .attr("href", "#top")
      .class("font-sans font-bold tracking-tight text-primary uppercase no-underline")
      .children("Branding"),
    navLabel: "Sections",
    home: link("#top", "Overview", Home01Icon),
    groups: sectionGroups.map((group) => ({
      label: group.label,
      items: group.items.map((item) => link(`#${item.id}`, item.label, item.icon)),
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
          MenuLabel(h, "Sidebar"),
          MenuCheck(h, {
            label: "Collapse to a rail",
            checked: model.isRailCollapsed,
            onChange: () => AppMessage.ToggledRail(),
          }),
          MenuNote(
            h,
            `Saved in this browser. ${Hotkeys.labelOf(RAIL_SHORTCUT)} switches the rail.`,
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
    onToggleRail: AppMessage.ToggledRail(),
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

const search = (h: Html.H<AppMessage>) =>
  Omnibar(h, {
    key: "site-search",
    props: {
      id: "site-search",
      placeholder: "Search sections and actions",
      page: null,
      index: searchIndex,
      results: [],
      searching: false,
      records: false,
      big: false,
    },
    onEmit: {
      ChangedText: () => undefined,
      SubmittedText: () => undefined,
      PickedCondition: () => undefined,
      RemovedFilter: () => undefined,
      Navigated: (navigation) => AppMessage.Navigated(navigation),
      SearchedRecords: () => undefined,
      SearchedAll: () => undefined,
    },
  });

const palette = (h: Html.H<AppMessage>, model: AppModel) =>
  CommandPalette(h, {
    key: "palette",
    props: {
      id: "palette",
      open: model.isPaletteOpen,
      placeholder: "Go to a section or run a command",
      index: searchIndex,
      results: [],
      searching: false,
      records: false,
    },
    onEmit: {
      RequestedOpen: () => AppMessage.RequestedOpenPalette(),
      RequestedClose: () => AppMessage.RequestedClosePalette(),
      Navigated: (navigation) => AppMessage.Navigated(navigation),
      SearchedRecords: () => undefined,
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
      ],
    ],
    active: model.settings ?? "appearance",
    onSelect: (section) => AppMessage.SelectedSettings({ section }),
    onClose: () => AppMessage.RequestedCloseSettings(),
    children:
      model.settings === "sidebar"
        ? [
            SettingRow(h, {
              as: "label",
              label: "Collapse to a rail",
              hint: `Icons only, wider on hover. ${Hotkeys.labelOf(RAIL_SHORTCUT)} switches it anywhere.`,
              control: h.input
                .attrs({ type: "checkbox", role: "switch" })
                .checked(model.isRailCollapsed)
                .on("change", AppMessage.ToggledRail()),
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
    .attr("id", "top")
    .class("max-w-3xl space-y-6 pb-10")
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
          "jfalava's brand and the UI built on it, from jfalava/ui: the tokens and type, the Effect UI blocks in their shared look, and what the same brand draws beyond the web, from share cards to terminal output. Every block here is live; this page is drawn with them.",
        ),
    );

const blockSections = (h: Html.H<AppMessage>, model: AppModel) => [
  section(h, {
    id: "frame",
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
          .on("click", AppMessage.ToggledRail())
          .children(model.isRailCollapsed ? "Expand the sidebar" : "Collapse the sidebar"),
        h.button
          .class("ui-button")
          .attr("type", "button")
          .on("click", AppMessage.ClickedTheme())
          .children(`Colour mode: ${themeLabels[model.theme]}`),
      ]),
    ),
  }),
  section(h, {
    id: "omnibar",
    title: "Omnibar and CommandPalette",
    description:
      "The header's Omnibar searches this page's sections and actions; / focuses it. The palette is the same bar in a dialog, on ⌘K (Ctrl+K elsewhere). Below, an Omnibar searches a page of its own: a scope chip, stack: conditions typed or picked from + Filter, and removable chips.",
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
      specimen(h, "A page's search", OmnibarDemo(h, { key: "omnibar-demo", props: {} })),
    ],
  }),
  section(h, {
    id: "toasts",
    title: "Toasts",
    description:
      "Toasts wraps the app once; anything below it posts to Effect's ToastProvider. A toast with the id of one on screen replaces it, so repeated feedback never piles up. Swipe one sideways to dismiss it.",
    content: ToastDemo(h, { key: "toast-demo", props: {} }),
  }),
  section(h, {
    id: "ledger",
    title: "Ledger",
    description:
      "A table of records. Sortable headings cycle ascending, descending and the rows' own order; the handles reorder rows by pointer or keyboard, and switch off while a column sort hides that order.",
    content: LedgerDemo(h, { key: "ledger-demo", props: {} }),
  }),
  section(h, {
    id: "vellum",
    title: "Vellum",
    description:
      "A Markdown body edited one block at a time. Click a block to edit its Markdown in place, turn it into another kind from its bar, drag a handle to reorder, or switch to the whole source.",
    content: VellumDemo(h, { key: "vellum-demo", props: {} }),
  }),
  section(h, {
    id: "folio",
    title: "Folio",
    description:
      "A full-window writer for one record, in a window here. Its History undoes per word, Save validates each field against a Schema, Details opens the side panel, and phones get their own bar.",
    content: FolioDemo(h, { key: "folio-demo", props: {} }),
  }),
  section(h, {
    id: "settings",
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
  }),
  section(h, {
    id: "hotkeys",
    title: "Hotkeys",
    description:
      "Key bindings as a Stream of Messages for a Subscription, through TanStack Hotkeys, which matches chords as each platform types them. Key caps name keys as your platform does. This page binds:",
    content: h.dl
      .class("grid max-w-xl grid-cols-[auto_1fr] items-center gap-x-6 gap-y-3 text-sm")
      .children(
        (
          [
            ["Mod+K", "Open the palette"],
            [RAIL_SHORTCUT, "Collapse or expand the sidebar"],
            ["/", "Search this page"],
          ] as const
        ).flatMap(([keys, what]) => [
          h.dt.children(Hotkeys.Kbd(h, Hotkeys.keysOf(keys))),
          h.dd.class("text-muted-foreground").children(what),
        ]),
      ),
  }),
];

export const App = Html.component({
  name: "BrandingApp",
  props: Schema.Struct({ theme: ThemeMode, isRailCollapsed: Schema.Boolean }),
  model: AppModel,
  message: AppMessage,
}).make({
  init: ($): AppModel => ({
    theme: $.props.theme,
    isRailCollapsed: $.props.isRailCollapsed,
    isRailSettling: false,
    isDrawerOpen: false,
    isPaletteOpen: false,
    isMenuOpen: false,
    settings: null,
  }),
  update: {
    ToggledRail: ($) => {
      const isCollapsed = !$.model.isRailCollapsed;
      return $.evolve({ isRailCollapsed: isCollapsed, isRailSettling: isCollapsed }).run(
        SaveRail.make({ isCollapsed }),
      );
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
    RequestedOpenPalette: ($) => $.evolve({ isPaletteOpen: true }),
    RequestedClosePalette: ($) => $.evolve({ isPaletteOpen: false }),
    RequestedOpenSettings: ($) => $.evolve({ settings: $.model.settings ?? "appearance" }),
    RequestedCloseSettings: ($) => $.evolve({ settings: null }),
    SelectedSettings: ($, { section: picked }) => $.evolve({ settings: picked }),
    // A pick closes the palette and the drawer, then runs its action or goes to its section.
    Navigated: ($, { href, isNewTab }) => {
      const closed = $.evolve({ isPaletteOpen: false, isDrawerOpen: false });
      if (href === actions.theme) {
        const mode = nextThemeMode($.model.theme);
        return closed.evolve({ theme: mode }).run(SaveTheme.make({ mode }));
      }
      if (href === actions.settings) {
        return closed.evolve({ settings: "appearance" });
      }
      if (href === actions.rail) {
        const isCollapsed = !$.model.isRailCollapsed;
        return closed.evolve({ isRailCollapsed: isCollapsed }).run(SaveRail.make({ isCollapsed }));
      }
      return closed.run(GoTo.make({ href, isNewTab }));
    },
  },
  subscriptions: ({ model }) => [
    model.theme === "system" &&
      Subscription.make("system-theme", model.theme, () =>
        systemThemeChanges.pipe(Stream.map(() => AppMessage.ChangedSystemTheme())),
      ),
    Subscription.make(
      "shortcuts",
      Hotkeys.stream<AppMessage>({
        bindings: [{ keys: RAIL_SHORTCUT, mapEvent: () => AppMessage.ToggledRail() }],
      }),
    ),
  ],
  view: (h, model) =>
    Toasts(h, {
      label: "Notifications",
      closeLabel: "Close",
      children: h.div.class("min-h-dvh md:grid md:grid-cols-[auto_minmax(0,1fr)]").children(
        sidebarView(h, model),
        Frame(h, {
          title: "Branding",
          menuLabel: "Open sections",
          onOpenNavigation: AppMessage.RequestedOpenDrawer(),
          search: search(h),
          content: h.div.children(
            intro(h),
            h.div.class("divide-y divide-border border-t border-border").children(
              typographySection(h),
              colorsSection(h),
              layoutSection(h),
              section(h, {
                id: "controls",
                title: "Controls",
                description:
                  "@jfalava/ui-look's own controls, for what an app draws around the blocks: buttons, cards, fields, a status select, pills, segments and key caps.",
                content: ControlsDemo(h, { key: "controls-demo", props: {} }),
              }),
              ...blockSections(h, model),
              cardsSection(h),
              terminalSection(h),
              packagesSection(h),
            ),
          ),
        }),
        palette(h, model),
        settingsWindow(h, model),
      ),
    }),
});
