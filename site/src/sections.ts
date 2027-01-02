import Book02Icon from "@hugeicons/core-free-icons/Book02Icon";
import BrowserIcon from "@hugeicons/core-free-icons/BrowserIcon";
import CommandLineIcon from "@hugeicons/core-free-icons/CommandLineIcon";
import DashboardSquare01Icon from "@hugeicons/core-free-icons/DashboardSquare01Icon";
import Home01Icon from "@hugeicons/core-free-icons/Home01Icon";
import Image01Icon from "@hugeicons/core-free-icons/Image01Icon";
import KeyboardIcon from "@hugeicons/core-free-icons/KeyboardIcon";
import LayoutLeftIcon from "@hugeicons/core-free-icons/LayoutLeftIcon";
import Notification01Icon from "@hugeicons/core-free-icons/Notification01Icon";
import PackageIcon from "@hugeicons/core-free-icons/PackageIcon";
import PaintBoardIcon from "@hugeicons/core-free-icons/PaintBoardIcon";
import PreferenceHorizontalIcon from "@hugeicons/core-free-icons/PreferenceHorizontalIcon";
import Search01Icon from "@hugeicons/core-free-icons/Search01Icon";
import StarIcon from "@hugeicons/core-free-icons/StarIcon";
import TableIcon from "@hugeicons/core-free-icons/TableIcon";
import TextFontIcon from "@hugeicons/core-free-icons/TextFontIcon";
import TextIcon from "@hugeicons/core-free-icons/TextIcon";
import ToggleOnIcon from "@hugeicons/core-free-icons/ToggleOnIcon";
import type { IconData } from "@jfalava/ui-effect-ui/icon";
import type { Result } from "@jfalava/ui-effect-ui/omnibar";

/**
 * The page's sections, in order: the Sidebar's groups, the search index, the addresses, and the
 * HTML page and share card `section-pages.ts` builds for each.
 */

export type SectionLink = Readonly<{
  id: string;
  label: string;
  icon: IconData;
  /** What a shared link says of the section; its card has room for two lines. */
  description: string;
}>;

export const sectionGroups: ReadonlyArray<
  Readonly<{ label: string; items: ReadonlyArray<SectionLink> }>
> = [
  {
    label: "Brand",
    items: [
      {
        id: "typography",
        label: "Typography",
        icon: TextFontIcon,
        description: "IBM Plex Sans, Zilla Slab and Google Sans Code, and the role each one plays.",
      },
      {
        id: "colors",
        label: "Colors",
        icon: PaintBoardIcon,
        description: "The brand's color tokens and their pairings, in light and dark.",
      },
      {
        id: "iconography",
        label: "Iconography",
        icon: StarIcon,
        description:
          "The Atlas mark and downloadable SVG icons, from stars and moons to black holes and wormholes.",
      },
      {
        id: "layout",
        label: "Layout",
        icon: DashboardSquare01Icon,
        description: "The frame, the gutters, the spacing scale and the reading width.",
      },
    ],
  },
  {
    label: "Look",
    items: [
      {
        id: "controls",
        label: "Controls",
        icon: ToggleOnIcon,
        description: "Buttons, cards, fields, selects, pills, tabs and key caps.",
      },
    ],
  },
  {
    label: "Blocks",
    items: [
      {
        id: "frame",
        label: "Sidebar and Frame",
        icon: LayoutLeftIcon,
        description: "An app's chrome: a sidebar that folds to a rail, and a sticky header.",
      },
      {
        id: "workspace",
        label: "Tabs and panes",
        icon: BrowserIcon,
        description: "Browser-style tabs that drag, split into panes and resize.",
      },
      {
        id: "omnibar",
        label: "Omnibar",
        icon: Search01Icon,
        description: "Search with scopes and filters, in the header or a command palette.",
      },
      {
        id: "toasts",
        label: "Toasts",
        icon: Notification01Icon,
        description: "Notifications that replace each other instead of piling up.",
      },
      {
        id: "ledger",
        label: "Ledger",
        icon: TableIcon,
        description: "A table of records with sorting, and rows and columns that move.",
      },
      {
        id: "vellum",
        label: "Vellum",
        icon: TextIcon,
        description: "A Markdown editor that works one block at a time.",
      },
      {
        id: "folio",
        label: "Folio",
        icon: Book02Icon,
        description: "A full-window writer for one record, with undo and validation.",
      },
      {
        id: "settings",
        label: "SettingsWindow",
        icon: PreferenceHorizontalIcon,
        description: "An app's settings in a window over it, with tabs on phones.",
      },
      {
        id: "hotkeys",
        label: "Hotkeys",
        icon: KeyboardIcon,
        description: "Key bindings as a stream, with key caps named as each platform does.",
      },
    ],
  },
  {
    label: "Beyond the web",
    items: [
      {
        id: "cards",
        label: "Cards",
        icon: Image01Icon,
        description: "Share cards in the brand, each drawn from its page's address.",
      },
      {
        id: "terminal",
        label: "Terminal",
        icon: CommandLineIcon,
        description: "Status lines, tables, progress and prompts for Effect and Blood CLIs.",
      },
      {
        id: "packages",
        label: "Packages",
        icon: PackageIcon,
        description: "One package per stack, on npm or git.",
      },
    ],
  },
];

const sectionLinks = sectionGroups.flatMap((group) => group.items);

/** The section an id names, or `null` for the Overview, as `top` and an unknown id are. */
export const sectionOf = (id: string): string | null =>
  sectionLinks.some((link) => link.id === id) ? id : null;

/** The link selects the share card, independently of the reader's colour mode. */
export const cardStyle = (pathname: string) =>
  pathname === "/night" || pathname.startsWith("/night/") ? "night" : "day";

/**
 * The section an address shows: the one its path names, such as `/cards`. A `#hash` that names
 * one wins, as sections were anchors, such as `/#cards`, before they had paths.
 */
export const sectionOfAddress = ({ pathname, hash }: Pick<Location, "pathname" | "hash">) =>
  sectionOf(hash.slice(1)) ??
  sectionOf(pathname.replace(/^\/(?:night\/)?/u, "").replace(/\/$/u, ""));

/** The path of a section, or of the Overview for `null`. */
export const pathOf = (section: string | null, style: "day" | "night" = "day") =>
  style === "night" ? (section === null ? "/night" : `/night/${section}`) : `/${section ?? ""}`;

/** A section's name, as its sidebar entry and its tab read. */
export const labelOf = (section: string | null) =>
  sectionLinks.find((link) => link.id === section)?.label ?? "Overview";

export const iconOf = (section: string | null) =>
  sectionLinks.find((link) => link.id === section)?.icon ?? Home01Icon;

/** The document's title while a section shows. */
export const titleOf = (section: string | null) =>
  section === null ? "Branding" : `${labelOf(section)} · Branding`;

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
      icon: item.icon,
      meta: group.label,
      href: pathOf(item.id),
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
