import ArrowUpRight01Icon from "@hugeicons/core-free-icons/ArrowUpRight01Icon";
import { Icon } from "@jfalava/ui-effect-ui/icon";
import type { Html } from "effect/ui/html";
import { glyphs, specimens } from "virtual:terminal-specimens";

import { cardFile } from "../../og/src/paths.ts";
import { cardSpecimens } from "./cards.ts";
import { section, specimen } from "./parts.ts";
import type { OpenSection } from "./parts.ts";
import { pathOf } from "./sections.ts";

/** What the brand draws outside web pages: share cards, terminal output, and where it ships. */

const cards = [
  { path: "/", label: "Branding" },
  ...cardSpecimens.pages.map((card) => ({ path: card.path, label: card.description })),
];

export const cardsSection = <M>(h: Html.H<M>, open: OpenSection<M>) =>
  section(h, {
    open,
    id: "cards",
    title: "Cards",
    description:
      "Atlas Day and Night share the same sky and dunes. Share a regular link for Day, or add /night before the page path for Night. Both links open the same page in the reader’s preferred theme.",
    content: h.div.class("space-y-8").children(
      cards.map((card) =>
        h.div.key(card.path).children(
          specimen(
            h,
            card.label,
            h.div.class("grid gap-4 lg:grid-cols-2").children(
              (["day", "night"] as const).map((style) => {
                const src = `${import.meta.env.BASE_URL}${cardFile(card.path, style)}`;
                const label = style === "day" ? "Atlas Day" : "Atlas Night";
                const href = card.path === "/" ? pathOf(null, style) : src;
                return h.a
                  .key(style)
                  .attr("href", href)
                  .class("block space-y-2 text-sm")
                  .children(
                    h.img
                      .attrs({
                        src,
                        alt: `${label}: ${card.label}`,
                        width: "1200",
                        height: "630",
                        loading: "lazy",
                      })
                      .class("aspect-[1200/630] w-full rounded-lg border border-border bg-muted"),
                    h.span.children(`${label} · ${card.path === "/" ? href : "JPEG"}`),
                  );
              }),
            ),
          ),
        ),
      ),
    ),
  });

/** picocolors' SGR attributes as brand tokens, so terminal colours follow the colour mode. */
const styleClasses = {
  bold: "font-semibold",
  dim: "text-muted-foreground",
  red: "text-destructive",
  green: "text-success",
  yellow: "text-warning",
  blue: "text-primary",
  cyan: "text-info",
} as const;

export const terminalSection = <M>(h: Html.H<M>, open: OpenSection<M>) =>
  section(h, {
    open,
    id: "terminal",
    title: "Terminal",
    description:
      "@jfalava/ui-effect-cli, the terminal UI of the Effect CLIs; Blood CLIs draw the same lines through jfa_cli. Every block is the package's own output, drawn when the page builds, with its unicode glyphs and ANSI colours mapped onto the brand's tokens.",
    content: [
      ...specimens.map((item) =>
        h.div
          .key(item.label)
          .children(
            specimen(
              h,
              item.label,
              h.div
                .class("space-y-2")
                .children(
                  h.pre
                    .class(
                      "max-w-full overflow-x-auto rounded-lg border border-border bg-card p-4 font-mono text-xs leading-relaxed text-card-foreground",
                    )
                    .children(
                      item.lines.map((line) =>
                        h.div.children(
                          line.length === 0
                            ? " "
                            : line.map((run) =>
                                h.span
                                  .class(run.styles.map((style) => styleClasses[style]).join(" "))
                                  .children(run.text),
                              ),
                        ),
                      ),
                    ),
                  h.p.class("type-meta font-mono").children(item.code),
                ),
            ),
          ),
      ),
      specimen(
        h,
        "Glyph sets",
        h.div
          .class("space-y-2")
          .children(
            h.table
              .class("type-ui")
              .children(
                h.thead.children(
                  h.tr
                    .class("text-left")
                    .children(
                      h.th.class("type-label pr-8 pb-2 text-muted-foreground").children("Glyph"),
                      h.th.class("type-label pr-8 pb-2 text-muted-foreground").children("unicode"),
                      h.th.class("type-label pb-2 text-muted-foreground").children("ascii"),
                    ),
                ),
                h.tbody
                  .class("font-mono")
                  .children(
                    glyphs.map((glyph) =>
                      h.tr
                        .key(glyph.name)
                        .children(
                          h.td.class("pr-8 text-muted-foreground").children(glyph.name),
                          h.td.class("pr-8").children(glyph.unicode),
                          h.td.children(glyph.ascii),
                        ),
                    ),
                  ),
              ),
            h.p
              .class("type-meta reading-measure")
              .children(
                "The default nerd set swaps the status and checkbox glyphs for Nerd Font icons, which need a Nerd Font; ascii is for output that agents read.",
              ),
          ),
      ),
    ],
  });

const packages = [
  {
    name: "@jfalava/ui-brand",
    href: "https://www.npmjs.com/package/@jfalava/ui-brand",
    use: "Any stack. Tokens, fonts, element defaults, type roles and layout classes in plain CSS, plus a Tailwind v4 theme.",
  },
  {
    name: "@jfalava/ui-effect-ui",
    href: "https://www.npmjs.com/package/@jfalava/ui-effect-ui",
    use: "Effect UI apps: the Sidebar, Frame, Omnibar, CommandPalette, Ledger, Vellum, Folio, SettingsWindow, Toasts and Hotkeys on this page, with no look of their own.",
  },
  {
    name: "@jfalava/ui-look",
    href: "https://www.npmjs.com/package/@jfalava/ui-look",
    use: "The look on this page: ui-effect-ui's blocks and the controls around them, drawn on ui-brand's Tailwind theme.",
  },
  {
    name: "@jfalava/ui-og",
    href: "https://www.npmjs.com/package/@jfalava/ui-og",
    use: "Share cards for any site, drawn in WebAssembly on Node, Bun or Cloudflare Workers. Its Vite plugin draws them during vite build.",
  },
  {
    name: "@jfalava/ui-astro",
    href: "https://www.npmjs.com/package/@jfalava/ui-astro",
    use: "Astro docs sites on Cloudflare's Nimbus: its components and theme in the brand. Astro components do not render here; the docs sites show them.",
  },
  {
    name: "@jfalava/ui-effect-cli",
    href: "https://www.npmjs.com/package/@jfalava/ui-effect-cli",
    use: "Effect CLIs: status lines, tables, progress, prompts, help and program status, one subpath each.",
  },
  {
    name: "jfa_cli",
    href: "https://github.com/jfalava/ui/tree/main/blood-cli",
    use: "Blood CLIs, from git: ui-effect-cli's glyph sets and status lines, OSC 7501 program status, a live row and help colours. A test keeps its lines ui-effect-cli's.",
  },
  {
    name: "jfa_ui",
    href: "https://github.com/jfalava/ui/tree/main/blood",
    use: "Native apps on Blood's ui, from git: buttons, tables, dialogs, menus, a sidebar and more, in neutral grays or a theme the app passes in.",
  },
];

export const packagesSection = <M>(h: Html.H<M>, open: OpenSection<M>) =>
  section(h, {
    open,
    id: "packages",
    title: "Packages",
    description:
      "The brand ships from jfalava/ui as one package per stack, on npm or git, each versioned on its own.",
    content: packages.map((item) =>
      h.div
        .key(item.name)
        .class("reading-measure space-y-1")
        .children(
          h.a
            .attrs({ href: item.href, target: "_blank", rel: "noopener noreferrer" })
            .class("inline-flex items-center gap-1 font-mono text-sm font-semibold")
            .children(item.name, Icon(h, ArrowUpRight01Icon, "size-4")),
          h.p.class("type-ui text-muted-foreground").children(item.use),
        ),
    ),
  });
