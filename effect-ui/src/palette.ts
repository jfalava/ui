import { Schema, Struct } from "effect";
import type { Types } from "effect";
import { UiSchema } from "effect/ui";
import { Html, HtmlSubscription } from "effect/ui/html";
import { Dialog } from "effect/ui/kit";

import { Kbd, isMac } from "./hotkeys.ts";
import {
  Omnibar,
  OmnibarLabels,
  Result,
  SourceResults,
  Suggestions,
  omnibarLabels,
} from "./omnibar.ts";
import type { OmnibarProps } from "./omnibar.ts";

/**
 * The command palette: the Omnibar in a dialog over the whole app, opened with ⌘K (Ctrl+K
 * elsewhere) from anywhere, even while typing, with the app command chord + K (Ctrl+⌘K on
 * macOS, Ctrl+Alt+K elsewhere), or with / outside a text field. ⌘K again or Escape closes it.
 *
 * The app owns `open`: it opens the palette on `RequestedOpen`, closes it on `RequestedClose`
 * and after a `Navigated` or `SearchedAll`, and feeds `results` for what `SearchedRecords` asks.
 * The bar starts empty each time it opens. ⌘Enter or ⌘-click on a row reports `isNewTab`.
 */

/**
 * The palette's words: the Omnibar's, plus its own. `newTabHint` is a template, not a function,
 * because props are a Schema: `{keys}` marks where the ⌘ Enter key caps go, so a language can
 * put them first, last or mid-sentence.
 */
export const CommandPaletteLabels = OmnibarLabels.mapFields(
  Struct.assign({
    /** The dialog's title, for screen readers. */
    title: Schema.String,
    /** The line under the list. */
    newTabHint: Schema.TemplateLiteral([Schema.String, "{keys}", Schema.String]),
  }),
);
export type CommandPaletteLabels = typeof CommandPaletteLabels.Type;

/** The palette's English, its labels unless the app passes others. */
export const commandPaletteLabels: CommandPaletteLabels = {
  ...omnibarLabels,
  title: "Command palette",
  newTabHint: "{keys} opens in a new tab",
};

export const CommandPaletteProps = Schema.Struct({
  /** Prefix for the element ids. */
  id: Schema.String,
  open: Schema.Boolean,
  placeholder: Schema.String,
  /** As the Omnibar's: pages and actions, searched as you type. */
  index: Schema.Array(Result),
  /** As the Omnibar's: what an empty bar lists, in groups. */
  suggestions: Schema.optionalKey(Schema.Array(Suggestions)),
  results: Schema.Array(SourceResults),
  searching: Schema.Boolean,
  /** As the Omnibar's: whether the app has record sources, true unless set. */
  records: Schema.optionalKey(Schema.Boolean),
  /** As the Omnibar's: record sources search as you type. */
  live: Schema.optionalKey(Schema.Boolean),
  /** As the Omnibar's: the label of the row that opens the app's search page for the text. */
  seeAll: Schema.optionalKey(Schema.String),
  /** Whether the palette listens for its shortcuts, true unless set. */
  shortcut: Schema.optionalKey(Schema.Boolean),
  /** The words it shows, in the app's language; any left out are `commandPaletteLabels`'. */
  labels: Schema.optionalKey(CommandPaletteLabels.mapFields(Struct.map(Schema.optionalKey))),
});
export type CommandPaletteProps = typeof CommandPaletteProps.Type;

/** The Omnibar's props for a palette: a big bar with no page search and no / of its own. */
const omnibarProps = (props: CommandPaletteProps): OmnibarProps => {
  const bar: Types.Mutable<OmnibarProps> = {
    id: props.id,
    placeholder: props.placeholder,
    page: null,
    index: props.index,
    results: props.results,
    searching: props.searching,
    big: true,
    shortcut: false,
  };
  if (props.suggestions !== undefined) {
    bar.suggestions = props.suggestions;
  }
  if (props.records !== undefined) {
    bar.records = props.records;
  }
  if (props.live !== undefined) {
    bar.live = props.live;
  }
  if (props.seeAll !== undefined) {
    bar.seeAll = props.seeAll;
  }
  if (props.labels !== undefined) {
    const { title: _title, newTabHint: _newTabHint, ...labels } = props.labels;
    bar.labels = labels;
  }
  return bar;
};

export const CommandPaletteEvents = UiSchema.TaggedEnum({
  RequestedOpen: {},
  RequestedClose: {},
  Navigated: { href: Schema.String, isNewTab: Schema.Boolean },
  SearchedRecords: { query: Schema.String },
  SearchedAll: { query: Schema.String, isNewTab: Schema.Boolean },
});
export type CommandPaletteEvents = typeof CommandPaletteEvents.Type;

export const CommandPaletteMessage = UiSchema.TaggedEnum({
  PressedShortcut: {},
  PressedSlash: {},
  RequestedClose: {},
  Navigated: { href: Schema.String, isNewTab: Schema.Boolean },
  SearchedRecords: { query: Schema.String },
  SearchedAll: { query: Schema.String, isNewTab: Schema.Boolean },
});
export type CommandPaletteMessage = typeof CommandPaletteMessage.Type;

export const CommandPalette = Html.component({
  name: "CommandPalette",
  props: CommandPaletteProps,
  model: Schema.Struct({}),
  message: CommandPaletteMessage,
  events: CommandPaletteEvents,
}).make({
  init: () => ({}),
  update: {
    // The palette's own shortcut toggles it.
    PressedShortcut: ($) =>
      $.emit(
        $.props.open ? CommandPaletteEvents.RequestedClose() : CommandPaletteEvents.RequestedOpen(),
      ),
    PressedSlash: ($) => ($.props.open ? $.model : $.emit(CommandPaletteEvents.RequestedOpen())),
    RequestedClose: ($) => $.emit(CommandPaletteEvents.RequestedClose()),
    Navigated: ($, { href, isNewTab }) =>
      $.emit(CommandPaletteEvents.Navigated({ href, isNewTab })),
    SearchedRecords: ($, { query }) => $.emit(CommandPaletteEvents.SearchedRecords({ query })),
    SearchedAll: ($, { query, isNewTab }) =>
      $.emit(CommandPaletteEvents.SearchedAll({ query, isNewTab })),
  },
  subscriptions: ({ props }) => [
    props.shortcut !== false &&
      HtmlSubscription.keySequences([
        // Shift is not read unless a row sets it, so `/` matches however the layout types it,
        // such as Shift+7 on a Spanish keyboard.
        {
          key: "k",
          mod: true,
          whileTyping: true,
          whileModal: true,
          message: CommandPaletteMessage.PressedShortcut(),
        },
        {
          key: "k",
          ctrl: true,
          meta: isMac,
          alt: !isMac,
          whileTyping: true,
          whileModal: true,
          message: CommandPaletteMessage.PressedShortcut(),
        },
        { key: "/", message: CommandPaletteMessage.PressedSlash() },
      ]),
  ],
  view: (h) => {
    const labels = { ...commandPaletteLabels, ...h.props.labels };
    const [before = "", after = ""] = labels.newTabHint.split("{keys}", 2);
    const beforeKeys = before.trimEnd();
    const afterKeys = after.trimStart();
    return h.div.class("contents").children(
      Dialog(h, {
        key: "palette",
        props: { open: h.props.open },
        onEmit: {
          RequestedOpen: () => undefined,
          RequestedClose: () => CommandPaletteMessage.RequestedClose(),
          Settled: () => undefined,
        },
        // The view needs one element even while the portal is closed.
        view: (dialog) =>
          h.div.class("contents").children(
            dialog.portal(h.div)?.children(
              dialog.backdrop(h.div)?.class("fixed inset-0 z-50 bg-black/60"),
              dialog
                .viewport(h.div)
                .class("fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]")
                .children(
                  dialog
                    .popup(h.div)
                    .class(
                      "box-border flex max-h-[76vh] w-full max-w-2xl flex-col rounded-xl bg-raised p-2 outline-none inset-shadow-lit shadow-overlay",
                    )
                    .children(
                      dialog.title(h.h2).class("sr-only").children(labels.title),
                      Omnibar(h, {
                        key: `${h.props.id}-omnibar`,
                        props: omnibarProps(h.props),
                        onEmit: {
                          Navigated: ({ href, isNewTab }) =>
                            CommandPaletteMessage.Navigated({ href, isNewTab }),
                          SearchedRecords: ({ query }) =>
                            CommandPaletteMessage.SearchedRecords({ query }),
                          SearchedAll: ({ query, isNewTab }) =>
                            CommandPaletteMessage.SearchedAll({ query, isNewTab }),
                          ChangedText: () => undefined,
                          SubmittedText: () => undefined,
                          RemovedFilter: () => undefined,
                          PickedCondition: () => undefined,
                        },
                      }),
                      h.p
                        .class(
                          "m-0 hidden items-center gap-1.5 px-2.5 pt-2 pb-0.5 text-xs text-muted-foreground md:flex",
                        )
                        .children(
                          // The flex gap spaces the caps, so the words beside them are trimmed.
                          ...(beforeKeys === "" ? [] : [beforeKeys]),
                          Kbd(h, [isMac ? "⌘" : "Ctrl", "Enter"]),
                          ...(afterKeys === "" ? [] : [afterKeys]),
                        ),
                    ),
                ),
            ),
          ),
      }),
    );
  },
});
