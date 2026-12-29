import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import { pathOf } from "./sections.ts";

/** Opens a section, by its id, in a tab of its own. */
export type OpenSection<M> = (id: string) => M;

/**
 * A section of the page: its heading and what it is, then its specimens. The heading links to
 * the section's address, so it copies and opens in a new browser tab as a link does; a plain click
 * opens the section in a tab of the page's own.
 */
export const section = <M, R>(
  h: Html.H<M>,
  config: Readonly<{
    id: string;
    title: string;
    description: string;
    content: View.Input<M, R>;
    open: OpenSection<M>;
  }>,
) =>
  h.section.class("space-y-6 py-10").children(
    h.div.class("reading-measure space-y-2").children(
      h.h2.class("type-section-title").children(
        h.a
          .attrs({ href: pathOf(config.id), title: "Open in a new tab" })
          .class("text-foreground no-underline hover:text-foreground")
          .on(
            "click",
            ({ button, ctrl, meta, shift, alt }) =>
              button === 0 && !ctrl && !meta && !shift && !alt ? config.open(config.id) : undefined,
            { preventDefault: true },
          )
          .children(config.title),
      ),
      h.p.class("type-body text-muted-foreground").children(config.description),
    ),
    h.div.class("space-y-8").children(config.content),
  );

/** One specimen, captioned when it needs a name. */
export const specimen = <M, R>(h: Html.H<M>, label: string | null, content: View.Input<M, R>) =>
  h.figure
    .class("space-y-3")
    .children(
      label !== null && h.figcaption.class("text-sm text-muted-foreground").children(label),
      content,
    );

/** Controls in a wrapping row. */
export const row = <M, R>(h: Html.H<M>, content: View.Input<M, R>) =>
  h.div.class("flex flex-wrap items-center gap-2").children(content);
