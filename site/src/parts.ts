import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

/** A section of the page: its anchored heading and what it is, then its specimens. */
export const section = <M, R>(
  h: Html.H<M>,
  config: Readonly<{ id: string; title: string; description: string; content: View.Input<M, R> }>,
) =>
  h.section
    .attr("id", config.id)
    .class("space-y-6 py-10")
    .children(
      h.div
        .class("reading-measure space-y-2")
        .children(
          h.h2
            .class("type-section-title")
            .children(
              h.a
                .attr("href", `#${config.id}`)
                .class("text-foreground no-underline hover:text-foreground")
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
