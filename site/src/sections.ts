import Book02Icon from "@hugeicons/core-free-icons/Book02Icon";
import CommandLineIcon from "@hugeicons/core-free-icons/CommandLineIcon";
import DashboardSquare01Icon from "@hugeicons/core-free-icons/DashboardSquare01Icon";
import Image01Icon from "@hugeicons/core-free-icons/Image01Icon";
import KeyboardIcon from "@hugeicons/core-free-icons/KeyboardIcon";
import LayoutTwoColumnIcon from "@hugeicons/core-free-icons/LayoutTwoColumnIcon";
import LayoutLeftIcon from "@hugeicons/core-free-icons/LayoutLeftIcon";
import Notification01Icon from "@hugeicons/core-free-icons/Notification01Icon";
import PackageIcon from "@hugeicons/core-free-icons/PackageIcon";
import PaintBoardIcon from "@hugeicons/core-free-icons/PaintBoardIcon";
import Search01Icon from "@hugeicons/core-free-icons/Search01Icon";
import Settings01Icon from "@hugeicons/core-free-icons/Settings01Icon";
import TableIcon from "@hugeicons/core-free-icons/TableIcon";
import TextFontIcon from "@hugeicons/core-free-icons/TextFontIcon";
import TextIcon from "@hugeicons/core-free-icons/TextIcon";
import ToggleOnIcon from "@hugeicons/core-free-icons/ToggleOnIcon";
import type { IconData } from "@jfalava/ui-effect-ui/icon";
import type { Result } from "@jfalava/ui-effect-ui/omnibar";

/** The page's sections, in order: the Sidebar's groups, the search index and the anchors. */

export type SectionLink = Readonly<{ id: string; label: string; icon: IconData }>;

export const sectionGroups: ReadonlyArray<
  Readonly<{ label: string; items: ReadonlyArray<SectionLink> }>
> = [
  {
    label: "Brand",
    items: [
      { id: "typography", label: "Typography", icon: TextFontIcon },
      { id: "colors", label: "Colors", icon: PaintBoardIcon },
      { id: "layout", label: "Layout", icon: DashboardSquare01Icon },
    ],
  },
  {
    label: "Look",
    items: [{ id: "controls", label: "Controls", icon: ToggleOnIcon }],
  },
  {
    label: "Blocks",
    items: [
      { id: "frame", label: "Sidebar and Frame", icon: LayoutLeftIcon },
      { id: "workspace", label: "Tabs and panes", icon: LayoutTwoColumnIcon },
      { id: "omnibar", label: "Omnibar", icon: Search01Icon },
      { id: "toasts", label: "Toasts", icon: Notification01Icon },
      { id: "ledger", label: "Ledger", icon: TableIcon },
      { id: "vellum", label: "Vellum", icon: TextIcon },
      { id: "folio", label: "Folio", icon: Book02Icon },
      { id: "settings", label: "SettingsWindow", icon: Settings01Icon },
      { id: "hotkeys", label: "Hotkeys", icon: KeyboardIcon },
    ],
  },
  {
    label: "Beyond the web",
    items: [
      { id: "cards", label: "Cards", icon: Image01Icon },
      { id: "terminal", label: "Terminal", icon: CommandLineIcon },
      { id: "packages", label: "Packages", icon: PackageIcon },
    ],
  },
];

const sectionLinks = sectionGroups.flatMap((group) => group.items);

/** The section an address's `#hash` names, or `null` for the Overview, as `#top` and an unknown anchor are. */
export const sectionOfHash = (hash: string): string | null => {
  const id = hash.replace(/^#/u, "");
  return sectionLinks.some((link) => link.id === id) ? id : null;
};

/** The anchor of a section, or of the Overview for `null`. */
export const hashOf = (section: string | null) => `#${section ?? "top"}`;

/** A section's name, as its sidebar entry and its tab read. */
export const labelOf = (section: string | null) =>
  sectionLinks.find((link) => link.id === section)?.label ?? "Overview";

/** The actions the palette and the header's search offer beside the sections. */
export const actions = {
  theme: "action:theme",
  settings: "action:settings",
  rail: "action:rail",
} as const;

/** Every section and action, as the Omnibar and the CommandPalette search them. */
export const searchIndex: ReadonlyArray<Result> = [
  ...sectionGroups.flatMap((group) =>
    group.items.map((item): Result => ({
      key: item.id,
      kind: "page",
      title: item.label,
      meta: group.label,
      href: `#${item.id}`,
      thumb: null,
      pills: [],
    })),
  ),
  {
    key: "theme",
    kind: "action",
    title: "Switch the colour mode",
    meta: "System, light, dark",
    href: actions.theme,
    thumb: null,
    pills: [],
  },
  {
    key: "settings",
    kind: "action",
    title: "Open settings",
    meta: "SettingsWindow",
    href: actions.settings,
    thumb: null,
    pills: [],
  },
  {
    key: "rail",
    kind: "action",
    title: "Collapse or expand the sidebar",
    meta: "Sidebar",
    href: actions.rail,
    thumb: null,
    pills: [],
  },
];
