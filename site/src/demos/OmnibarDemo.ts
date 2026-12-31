import { Omnibar } from "@jfalava/ui-effect-ui/omnibar";
import type { Condition, Filter } from "@jfalava/ui-effect-ui/omnibar";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { GoTo } from "../navigate.ts";
import { Stack, packages, stackLabels } from "../packages.ts";
import { searchIndex } from "../sections.ts";

/**
 * An Omnibar that searches a page: the Packages scope chip, a typed `stack:` condition or the
 * + Filter picker, and the packages it leaves below. Dropping the scope searches the page's
 * sections instead.
 */

const OmnibarMessage = UiSchema.TaggedEnum({
  ChangedText: { text: Schema.String },
  PickedCondition: { key: Schema.String, value: Schema.String, text: Schema.String },
  RemovedFilter: { key: Schema.String },
  Navigated: { href: Schema.String, isNewTab: Schema.Boolean },
});

const sections = searchIndex.filter((item) => item.kind === "page");

export const OmnibarDemo = Html.component({
  name: "OmnibarDemo",
  /** Prefixes its element ids, so the demo can show in several panes at once. */
  props: Schema.Struct({ scope: Schema.String }),
  model: Schema.Struct({ text: Schema.String, stacks: Schema.Array(Stack) }),
  message: OmnibarMessage,
}).make({
  init: () => ({ text: "", stacks: [] }),
  update: {
    ChangedText: ($, { text }) => $.evolve({ text }),
    PickedCondition: ($, { value, text }) =>
      Schema.is(Stack)(value)
        ? $.evolve({
            text,
            stacks: $.model.stacks.includes(value)
              ? $.model.stacks.filter((stack) => stack !== value)
              : [...$.model.stacks, value],
          })
        : $.model,
    RemovedFilter: ($, { key }) =>
      $.evolve({ stacks: $.model.stacks.filter((stack) => `stack:${stack}` !== key) }),
    Navigated: ($, { href, isNewTab }) => $.run(GoTo.make({ href, isNewTab })),
  },
  view: (h, model) => {
    const conditions: ReadonlyArray<Condition> = [
      {
        key: "stack",
        label: "Stack",
        options: Stack.literals.map((stack) => ({
          value: stack,
          label: stackLabels[stack],
          selected: model.stacks.includes(stack),
        })),
      },
    ];
    const filters: ReadonlyArray<Filter> = model.stacks.map((stack) => ({
      key: `stack:${stack}`,
      label: `Stack: ${stackLabels[stack]}`,
    }));
    const query = model.text.trim().toLowerCase();
    const found = packages.filter(
      (item) =>
        (model.stacks.length === 0 || model.stacks.includes(item.stack)) &&
        (query === "" || `${item.name} ${item.summary}`.toLowerCase().includes(query)),
    );
    return h.div.class("max-w-2xl space-y-4").children(
      Omnibar(h, {
        props: {
          id: `${h.props.scope}-packages-search`,
          placeholder: "Search sections",
          labels: {
            addCondition: "Filter by stack",
            conditionsHint:
              "Matches any selected stack. Type stack:web and press Space to add a filter.",
            searchEverythingHint: "Sections",
            pagesAndActions: "Sections",
          },
          page: {
            scope: "Packages",
            placeholder: "Search packages",
            text: model.text,
            filters,
            conditions,
            submits: false,
          },
          index: sections,
          results: [],
          searching: false,
          records: false,
          big: false,
          // The header's Omnibar answers /.
          shortcut: false,
        },
        onEmit: {
          ChangedText: ({ text }) => OmnibarMessage.ChangedText({ text }),
          SubmittedText: ({ text }) => OmnibarMessage.ChangedText({ text }),
          PickedCondition: (condition) => OmnibarMessage.PickedCondition(condition),
          RemovedFilter: ({ key }) => OmnibarMessage.RemovedFilter({ key }),
          Navigated: (navigation) => OmnibarMessage.Navigated(navigation),
          SearchedRecords: () => undefined,
          SearchedAll: () => undefined,
        },
      }),
      h.ul
        .class("ui-card grid gap-1 text-sm")
        .children(
          found.length === 0
            ? h.li.class("text-muted-foreground").children("No package matches.")
            : found.map((item) =>
                h.li
                  .key(item.name)
                  .class("flex flex-wrap items-baseline justify-between gap-x-4")
                  .children(
                    h.span.class("font-mono font-medium").children(item.name),
                    h.span.class("text-muted-foreground").children(item.summary),
                  ),
              ),
        ),
    );
  },
});
