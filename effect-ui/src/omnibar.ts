import Add01Icon from "@hugeicons/core-free-icons/Add01Icon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import File01Icon from "@hugeicons/core-free-icons/File01Icon";
import PlusSignSquareIcon from "@hugeicons/core-free-icons/PlusSignSquareIcon";
import Search01Icon from "@hugeicons/core-free-icons/Search01Icon";
import Tag01Icon from "@hugeicons/core-free-icons/Tag01Icon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import { Data, Schema, Stream, Struct } from "effect";
import { Component, Subscription, UiSchema } from "effect/ui";
import { Html, HtmlCommand, HtmlSubscription } from "effect/ui/html";

import { Kbd } from "./hotkeys.ts";
import { Icon, segment } from "./parts.ts";

/**
 * The omnibar: a search bar for an app's header. On a page with its own search it is that
 * page's search: a scope chip naming the page, filter chips, the text, and + Filter for the
 * page's conditions; a typed condition such as `rating:e` becomes a filter. Dropping the scope
 * chip (its ×, or Backspace in the empty field), or a page without a search, makes it search
 * everything: the app's pages and actions as you type, and its records on Enter.
 *
 * The page owns its search state, as props in and events out; the omnibar owns only what is open
 * and highlighted. Press / anywhere to focus it.
 */

// PROPS

/** A pill's colour, for kinds of record such as tag categories. */
export const Tone = Schema.Literals(["plain", "red", "orange", "green", "blue", "purple"]);
export type Tone = typeof Tone.Type;

export const Pill = Schema.Struct({ text: Schema.String, tone: Tone });
export type Pill = typeof Pill.Type;

/** One thing global search found: a page, an action or a record. */
export const Result = Schema.Struct({
  key: Schema.String,
  kind: Schema.Literals(["page", "action", "record"]),
  title: Schema.String,
  meta: Schema.String,
  href: Schema.String,
  thumb: Schema.NullOr(Schema.String),
  pills: Schema.Array(Pill),
});
export type Result = typeof Result.Type;

/** What one record source found for `query`. */
export const SourceResults = Schema.Struct({
  source: Schema.String,
  label: Schema.String,
  query: Schema.String,
  items: Schema.Array(Result),
});
export type SourceResults = typeof SourceResults.Type;

/** Results an empty bar lists under one heading, such as a picker's open tabs. */
export const Suggestions = Schema.Struct({ label: Schema.String, items: Schema.Array(Result) });
export type Suggestions = typeof Suggestions.Type;

export const ConditionOption = Schema.Struct({
  value: Schema.String,
  label: Schema.String,
  selected: Schema.Boolean,
});
export type ConditionOption = typeof ConditionOption.Type;

/** A filter a page offers: `rating` with `e`, `q` and `s`, typed as `rating:e`. */
export const Condition = Schema.Struct({
  key: Schema.String,
  label: Schema.String,
  options: Schema.Array(ConditionOption),
});
export type Condition = typeof Condition.Type;

/** A filter the page has applied, drawn as a removable chip. */
export const Filter = Schema.Struct({ key: Schema.String, label: Schema.String });
export type Filter = typeof Filter.Type;

/** The active page's search. */
export const PageSearch = Schema.Struct({
  /** The scope chip: the page's name. */
  scope: Schema.String,
  placeholder: Schema.String,
  text: Schema.String,
  filters: Schema.Array(Filter),
  conditions: Schema.Array(Condition),
  /** Whether Enter with nothing highlighted submits the text, for pages that search on Enter. */
  submits: Schema.Boolean,
});
export type PageSearch = typeof PageSearch.Type;

// LABELS

/**
 * A label that takes a value: a whole sentence with `{name}` where the value goes, wherever the
 * language puts it. Templates rather than functions, because props are a Schema: they encode as
 * JSON for the server's state and compare by value.
 */
const naming = <const Name extends string>(name: Name) =>
  Schema.TemplateLiteral([Schema.String, `{${name}}`, Schema.String]);

/** A label that takes two values, in either order. */
const namingBoth = <const A extends string, const B extends string>(a: A, b: B) =>
  Schema.Union([
    Schema.TemplateLiteral([Schema.String, `{${a}}`, Schema.String, `{${b}}`, Schema.String]),
    Schema.TemplateLiteral([Schema.String, `{${b}}`, Schema.String, `{${a}}`, Schema.String]),
  ]);

/** Every word the omnibar shows or reads out; `omnibarLabels` has the English. */
export const OmnibarLabels = Schema.Struct({
  /** The field's name for screen readers while it searches everything. */
  searchEverything: Schema.String,
  /** The field's name for screen readers on a page's search. */
  searchScope: naming("scope"),
  /** The scope chip's ×. */
  dropScope: naming("scope"),
  /** A filter chip's ×; `{filter}` is the chip's label. */
  removeFilter: naming("filter"),
  /** The tooltip on the / key cap. */
  slashHint: Schema.String,
  /** The button that opens the condition picker. */
  filter: Schema.String,
  /** The list's name for screen readers. */
  results: Schema.String,
  searching: Schema.String,
  nothingFound: Schema.String,
  /** The keys line under the list, on a page's search. */
  pageKeys: Schema.String,
  /** The keys line under the list, searching everything. */
  globalKeys: Schema.String,
  /** The heading over the index's pages and actions. */
  pagesAndActions: Schema.String,
  /** The heading over the row that searches the record sources. */
  records: Schema.String,
  searchRecordsFor: naming("text"),
  /** That row's hint: the key that runs it. */
  searchRecordsKey: Schema.String,
  /** The heading over the `seeAll` row. */
  everything: Schema.String,
  /** The `seeAll` row; `{seeAll}` is the `seeAll` prop, and may be left out. */
  seeAllFor: naming("text"),
  seeAllHint: Schema.String,
  /** The heading over a page search's row that searches everything instead. */
  everywhere: Schema.String,
  searchEverythingFor: naming("text"),
  searchEverythingHint: Schema.String,
  /** The heading over typed conditions. */
  conditions: Schema.String,
  /** A condition's option, as rows and the picker name it. */
  conditionOption: namingBoth("condition", "option"),
  /** The hint on a typed condition that is already applied. */
  removeCondition: Schema.String,
  /** The picker's name for screen readers. */
  filterConditions: Schema.String,
  /** The picker's heading. */
  addCondition: Schema.String,
  closeFilters: Schema.String,
  /** The name of the picker's row of condition groups. */
  conditionFields: Schema.String,
  /** The group that shows every condition. */
  allConditions: Schema.String,
  /** The line under the picker. */
  conditionsHint: Schema.String,
});
export type OmnibarLabels = typeof OmnibarLabels.Type;

/** The omnibar's English, its labels unless the app passes others. */
export const omnibarLabels: OmnibarLabels = {
  searchEverything: "Search everything",
  searchScope: "Search {scope}",
  dropScope: "Search everything instead of {scope}",
  removeFilter: "Remove {filter}",
  slashHint: "Press / to search",
  filter: "Filter",
  results: "Search results",
  searching: "Searching…",
  nothingFound: "Nothing found.",
  pageKeys: "↑↓ move · Enter picks · Backspace removes the last filter · Esc closes",
  globalKeys: "↑↓ move · Enter runs the highlighted row · Esc closes",
  pagesAndActions: "Pages and actions",
  records: "Records",
  searchRecordsFor: "Search records for “{text}”",
  searchRecordsKey: "Enter",
  everything: "Everything",
  seeAllFor: "{seeAll} for “{text}”",
  seeAllHint: "Every match",
  everywhere: "Everywhere",
  searchEverythingFor: "Search everything for “{text}”",
  searchEverythingHint: "Pages and records",
  conditions: "Conditions",
  conditionOption: "{condition}: {option}",
  removeCondition: "Remove",
  filterConditions: "Filter conditions",
  addCondition: "Add a condition",
  closeFilters: "Close filters",
  conditionFields: "Condition fields",
  allConditions: "All",
  conditionsHint: "Conditions combine with AND. Select again to remove, or type them: rating:e.",
};

/** Some of the labels, for an app that passes only the ones it changes. */
const PartialOmnibarLabels = OmnibarLabels.mapFields(Struct.map(Schema.optionalKey));

/** A label template with its `{name}`s replaced, in one pass so a value is never read again. */
const fill = (template: string, values: Readonly<Record<string, string>>) =>
  template.replaceAll(/\{(\w+)\}/gu, (match, name: string) => values[name] ?? match);

export const OmnibarProps = Schema.Struct({
  /** Prefix for the element ids; give each omnibar on a page its own. */
  id: Schema.String,
  /** Shown when searching everything. */
  placeholder: Schema.String,
  /** The active page's search, or null for a page without one. */
  page: Schema.NullOr(PageSearch),
  /**
   * Pages and actions, searched as you type. With no text and no `suggestions`, its actions are
   * listed.
   */
  index: Schema.Array(Result),
  /**
   * What an empty bar lists, in order, each group under its label; typing searches `index`, so
   * put these there too to find them by name. Without it, an empty bar lists eight of the
   * actions in `index`.
   */
  suggestions: Schema.optionalKey(Schema.Array(Suggestions)),
  /** What the record sources found; only results for the searched query show. */
  results: Schema.Array(SourceResults),
  /** Whether record sources are still searching. */
  searching: Schema.Boolean,
  /**
   * Whether the app has record sources, true unless set. Without them, typed text lists only the
   * matching `index` results, and Enter picks the first.
   */
  records: Schema.optionalKey(Schema.Boolean),
  /**
   * Whether record sources search as you type, false unless set: each change of the text asks
   * them through `SearchedRecords`, and their `results` show for it without an Enter first.
   */
  live: Schema.optionalKey(Schema.Boolean),
  /**
   * The label of a row that hands the typed text to the app's own search page, such as "Search
   * everything", reported as `SearchedAll`. It comes first, so Enter shows every match, unless
   * exactly one other row matches and nothing is still searching: then that row comes first.
   */
  seeAll: Schema.optionalKey(Schema.String),
  /** Home's big centred bar, with results always listed under it. */
  big: Schema.Boolean,
  /**
   * Whether / focuses this omnibar, true unless set. With several on a page, leave it on for one
   * at most: each listens for /, and the last to start wins.
   */
  shortcut: Schema.optionalKey(Schema.Boolean),
  /**
   * Focuses the field when the omnibar mounts with it non-zero, and each time it changes to
   * another non-zero value; 0 or unset never focuses. An app bumps one counter for its own
   * shortcut and passes it to the omnibar that should take focus, and 0 to the rest.
   */
  focusRequest: Schema.optionalKey(Schema.Finite),
  /** The words it shows, in the page's language; any left out are `omnibarLabels`' English. */
  labels: Schema.optionalKey(PartialOmnibarLabels),
});
export type OmnibarProps = typeof OmnibarProps.Type;

const labelsOf = (props: OmnibarProps): OmnibarLabels => ({ ...omnibarLabels, ...props.labels });

/** What the omnibar reports. The page applies the first four to its own search. */
export const OmnibarEvents = UiSchema.TaggedEnum({
  ChangedText: { text: Schema.String },
  SubmittedText: { text: Schema.String },
  RemovedFilter: { key: Schema.String },
  /** Toggle condition `key:value`, and set the text to `text` (what was typed before it). */
  PickedCondition: { key: Schema.String, value: Schema.String, text: Schema.String },
  /**
   * Go to a page, action or record. `isNewTab` when ⌘ (Ctrl elsewhere) was held on Enter or the
   * click, for an app to open it beside the current view.
   */
  Navigated: { href: Schema.String, isNewTab: Schema.Boolean },
  /** Search the record sources for `query`, and pass what they find back in `results`. */
  SearchedRecords: { query: Schema.String },
  /** Show every match for `query` on the app's search page: the `seeAll` row was picked. */
  SearchedAll: { query: Schema.String, isNewTab: Schema.Boolean },
});
export type OmnibarEvents = typeof OmnibarEvents.Type;

// MODEL

export const OmnibarModel = Schema.Struct({
  open: Schema.Boolean,
  picker: Schema.Boolean,
  /** The condition group the picker shows: a condition's key, or `all`. */
  group: Schema.String,
  /** The highlighted row, or -1. */
  highlight: Schema.Int,
  /** The page's search was dropped: search everything. */
  global: Schema.Boolean,
  /** The text when searching everything. */
  query: Schema.String,
  /** The query Enter asked the record sources for; typing alone only filters pages. */
  searched: Schema.String,
});
export type OmnibarModel = typeof OmnibarModel.Type;

const closed: OmnibarModel = {
  open: false,
  picker: false,
  group: "all",
  highlight: -1,
  global: false,
  query: "",
  searched: "",
};

// ITEMS

/** What picking an item does. */
export type Run = Data.TaggedEnum<{
  Condition: { readonly key: string; readonly value: string; readonly text: string };
  Go: { readonly href: string };
  Everywhere: { readonly query: string };
  Records: { readonly query: string };
  All: { readonly query: string };
}>;
export const Run = Data.taggedEnum<Run>();

export type Item = Readonly<{
  key: string;
  section: string;
  label: string;
  meta: string;
  lead: "condition" | "page" | "action" | "record" | "search";
  thumb?: string | null;
  pills?: ReadonlyArray<Pill>;
  selected?: boolean;
  run: Run;
}>;

const words = (text: string) => text.trim().split(/\s+/u).filter(Boolean);
const normal = (text: string) => text.toLowerCase().replaceAll("_", " ");

/** The condition being typed: the text's last word, unless a space ended it. */
const lastToken = (text: string) => (/\s$/u.test(text) ? "" : (words(text).at(-1) ?? ""));
/** The text before the last word, with a space to type on after, or nothing. */
const beforeLast = (text: string) => {
  const rest = words(text).slice(0, -1).join(" ");
  return rest ? `${rest} ` : "";
};

/** Conditions matching the typed token: `rating:e`, `ra`, or an option name like `expl`. */
export const conditionItems = (
  page: PageSearch,
  labels: OmnibarLabels = omnibarLabels,
): ReadonlyArray<Item> => {
  const token = normal(lastToken(page.text));
  if (token.length < 2) {
    return [];
  }
  const [rawKey = "", rawValue] = token.split(":", 2);
  return page.conditions
    .flatMap((condition) =>
      condition.options
        .filter((option) => {
          const keyMatches =
            normal(condition.key).startsWith(rawKey) || normal(condition.label).startsWith(rawKey);
          return rawValue === undefined
            ? keyMatches || normal(option.label).startsWith(token) || normal(option.value) === token
            : keyMatches &&
                (normal(option.label).startsWith(rawValue) ||
                  normal(option.value).startsWith(rawValue));
        })
        .map((option): Item => ({
          key: `condition:${condition.key}:${option.value}`,
          section: labels.conditions,
          label: fill(labels.conditionOption, {
            condition: condition.label,
            option: option.label,
          }),
          meta: option.selected ? labels.removeCondition : `${condition.key}:${option.value}`,
          lead: "condition",
          selected: option.selected,
          run: Run.Condition({
            key: condition.key,
            value: option.value,
            text: beforeLast(page.text),
          }),
        })),
    )
    .slice(0, 8);
};

/** The condition the last word spells exactly (`rating:e`), which Space turns into a filter. */
export const exactCondition = (page: PageSearch): Item | undefined => {
  const key = `condition:${lastToken(page.text).toLowerCase()}`;
  return conditionItems(page).find((item) => item.key.toLowerCase() === key);
};

/** Whether `values` contain every typed word. */
export const matchesQuery = (query: string, ...values: ReadonlyArray<string>) => {
  const haystack = normal(values.join(" "));
  return words(normal(query)).every((word) => haystack.includes(word));
};

export const globalItems = (
  query: string,
  index: ReadonlyArray<Result>,
  results: ReadonlyArray<SourceResults>,
  searched: string,
  suggestions?: ReadonlyArray<Suggestions>,
  hasRecords = true,
  isLive = false,
  seeAll?: string,
  searching = false,
  labels: OmnibarLabels = omnibarLabels,
): ReadonlyArray<Item> => {
  const asItem =
    (section: string) =>
    (result: Result): Item => ({
      key: result.key,
      section,
      label: result.title,
      meta: result.meta,
      lead: result.kind,
      thumb: result.thumb,
      pills: result.pills,
      run: Run.Go({ href: result.href }),
    });
  const trimmed = query.trim();
  if (!trimmed && suggestions !== undefined) {
    return suggestions.flatMap((group) => group.items.map(asItem(group.label)));
  }
  const shortcuts = index
    .filter((result) =>
      trimmed ? matchesQuery(trimmed, result.title, result.meta) : result.kind === "action",
    )
    .slice(0, trimmed ? 6 : 8)
    .map(asItem(labels.pagesAndActions));
  // Records are asked for on Enter, so the first row offers that until it has run; live ones
  // are asked for as the text changes.
  const ask: ReadonlyArray<Item> =
    hasRecords && !isLive && trimmed && searched !== trimmed
      ? [
          {
            key: "records",
            section: labels.records,
            label: fill(labels.searchRecordsFor, { text: trimmed }),
            meta: labels.searchRecordsKey,
            lead: "search",
            run: Run.Records({ query: trimmed }),
          },
        ]
      : [];
  const records =
    trimmed && (isLive || searched === trimmed)
      ? results
          .filter((source) => source.query === trimmed)
          .flatMap((source) => source.items.map(asItem(source.label)))
      : [];
  const found = [...ask, ...shortcuts, ...records];
  if (seeAll === undefined || !trimmed) {
    return found;
  }
  const all: Item = {
    key: "all",
    section: labels.everything,
    label: fill(labels.seeAllFor, { seeAll, text: trimmed }),
    meta: labels.seeAllHint,
    lead: "search",
    run: Run.All({ query: trimmed }),
  };
  // A lone match is what Enter should open; with several, or more on the way, it shows them all.
  return found.length === 1 && !searching ? [...found, all] : [all, ...found];
};

export const pageItems = (
  page: PageSearch,
  labels: OmnibarLabels = omnibarLabels,
): ReadonlyArray<Item> => {
  const text = page.text.trim();
  return [
    ...conditionItems(page, labels),
    ...(text
      ? [
          {
            key: "everywhere",
            section: labels.everywhere,
            label: fill(labels.searchEverythingFor, { text }),
            meta: labels.searchEverythingHint,
            lead: "search" as const,
            run: Run.Everywhere({ query: text }),
          },
        ]
      : []),
  ];
};

/** The page search in effect: none once its scope is dropped. */
const activePage = (props: OmnibarProps, model: OmnibarModel) => (model.global ? null : props.page);

export const itemsOf = (props: OmnibarProps, model: OmnibarModel): ReadonlyArray<Item> => {
  const page = activePage(props, model);
  const labels = labelsOf(props);
  return page
    ? pageItems(page, labels)
    : globalItems(
        model.query,
        props.index,
        props.results,
        model.searched,
        props.suggestions,
        props.records !== false,
        props.live === true,
        props.seeAll,
        props.searching,
        labels,
      );
};

/**
 * The row Enter runs: the highlighted one, or the first when searching everything with text
 * typed, where it reads as highlighted. -1 for none, as on an empty bar, so a stray Enter there
 * goes nowhere.
 */
const activeIndex = (props: OmnibarProps, model: OmnibarModel) =>
  model.highlight >= 0 || activePage(props, model) !== null || model.query.trim() === ""
    ? model.highlight
    : 0;

/**
 * Which keys the field hands to the omnibar; the rest type as usual. Escape only while it has a
 * dropdown or the picker to close, so a dialog around it closes on the next one.
 */
const handlesKey = (props: OmnibarProps, model: OmnibarModel, key: string) => {
  const page = activePage(props, model);
  const text = page ? page.text : model.query;
  return (
    ["ArrowDown", "ArrowUp", "Enter"].includes(key) ||
    (key === "Escape" && ((model.open && !props.big) || model.picker)) ||
    (key === "Backspace" && text === "" && (page !== null || model.global)) ||
    (key === " " && page !== null && exactCondition(page) !== undefined)
  );
};

// COMPONENT

export const OmnibarMessage = UiSchema.TaggedEnum({
  FocusedInput: {},
  RequestedFocus: {},
  RequestedClose: {},
  /** `isNewTab`: ⌘ (Ctrl elsewhere) was held, which only Enter reads. */
  PressedKey: { key: Schema.String, isNewTab: Schema.optionalKey(Schema.Boolean) },
  UpdatedText: { text: Schema.String },
  ClickedItem: { index: Schema.Int, isNewTab: Schema.optionalKey(Schema.Boolean) },
  HoveredItem: { index: Schema.Int },
  ClickedFilterButton: {},
  ClickedGroup: { group: Schema.String },
  ClickedConditionOption: { key: Schema.String, value: Schema.String },
  ClickedRemoveFilter: { key: Schema.String },
  ClickedDropScope: {},
});
export type OmnibarMessage = typeof OmnibarMessage.Type;

const Input = Html.ref("OmnibarInput", "input");

const focusInput = HtmlCommand.focus(Input, () => Component.noop);

/** The highlighted row, kept in view as the arrows move it through a list that scrolls. */
const ActiveRow = Html.ref("OmnibarActiveRow", "button");

const revealActive = HtmlCommand.scrollIntoView(ActiveRow, () => Component.noop, {
  block: "nearest",
});

const OmnibarDef = Html.component({
  name: "Omnibar",
  props: OmnibarProps,
  model: OmnibarModel,
  message: OmnibarMessage,
  events: OmnibarEvents,
});

/** Carries out a picked row. */
const run = OmnibarDef.update("ClickedItem", ($, { index, isNewTab = false }) => {
  const item = itemsOf($.props, $.model)[index];
  if (item === undefined) {
    return $.model;
  }
  return Run.$match(item.run, {
    Condition: ({ key, value, text }) =>
      $.evolve({ highlight: -1, picker: false }).emit(
        OmnibarEvents.PickedCondition({ key, value, text }),
      ),
    Go: ({ href }) => $.set(closed).emit(OmnibarEvents.Navigated({ href, isNewTab })),
    Everywhere: ({ query }) =>
      $.props.records === false
        ? $.evolve({ global: true, query, highlight: -1, open: true }).run(focusInput)
        : $.evolve({ global: true, query, searched: query, highlight: -1, open: true })
            .emit(OmnibarEvents.SearchedRecords({ query }))
            .run(focusInput),
    Records: ({ query }) =>
      $.evolve({ searched: query, highlight: -1 }).emit(OmnibarEvents.SearchedRecords({ query })),
    All: ({ query }) => $.set(closed).emit(OmnibarEvents.SearchedAll({ query, isNewTab })),
  });
});

const pressedKey = OmnibarDef.update("PressedKey", ($, { key, isNewTab = false }) => {
  const items = itemsOf($.props, $.model);
  const page = activePage($.props, $.model);
  const active = activeIndex($.props, $.model);
  const pick = (index: number) => run($, OmnibarMessage.ClickedItem({ index, isNewTab }));
  switch (key) {
    // The arrows move from the row that reads as highlighted, which may not be `highlight`.
    case "ArrowDown":
      return $.evolve({ open: true, highlight: Math.min(items.length - 1, active + 1) }).run(
        revealActive,
      );
    case "ArrowUp":
      return $.evolve({ highlight: Math.max(-1, active - 1) }).run(revealActive);
    case "Escape":
      return $.evolve({ open: false, picker: false, highlight: -1 });
    case " ": {
      const exact = page ? exactCondition(page) : undefined;
      return exact === undefined
        ? $.model
        : pick(items.findIndex((item) => item.key === exact.key));
    }
    case "Backspace": {
      if (page) {
        const last = page.filters.at(-1);
        return last
          ? $.emit(OmnibarEvents.RemovedFilter({ key: last.key }))
          : $.evolve({ global: true, query: "", highlight: -1 });
      }
      return $.model.global ? $.evolve({ global: false, query: "", highlight: -1 }) : $.model;
    }
    case "Enter": {
      if (active >= 0) {
        return pick(active);
      }
      if (page === null) {
        return $.model;
      }
      const first = items[0];
      // A typed `key:value` picks its condition; so does Enter where text has no other use.
      if (
        first !== undefined &&
        Run.$is("Condition")(first.run) &&
        (page.text.includes(":") || !page.submits)
      ) {
        return pick(0);
      }
      return page.submits ? $.emit(OmnibarEvents.SubmittedText({ text: page.text })) : $.model;
    }
    default:
      return $.model;
  }
});

/**
 * What Tailwind's preflight gives a button with its own horizontal padding, set on the element so
 * the block draws the same in an app that loads Tailwind's utilities without preflight.
 */
const bare = "m-0 box-border border-0 py-0 [font-family:inherit] text-inherit";

const Chip = <M>(
  h: Html.H<M>,
  options: Readonly<{ label: string; onRemove: M; removeLabel: string; scope?: boolean }>,
) =>
  h.span
    .class(
      "flex h-7 shrink-0 items-center gap-1 rounded-md pr-1 pl-2 text-[0.8125rem] font-medium",
      options.scope ? "bg-raised" : "bg-nested",
    )
    .children(
      options.label,
      h.button
        .attrs({ type: "button", "aria-label": options.removeLabel })
        .on("click", options.onRemove)
        .class(
          "m-0 grid size-5 place-items-center rounded-sm border-0 bg-foreground/10 p-0 text-inherit hover:bg-foreground/20",
        )
        .children(Icon(h, Cancel01Icon, { className: "size-3" })),
    );

const tones: Record<Tone, string> = {
  plain: "bg-nested text-muted-foreground",
  red: "bg-[#f87171]/15 text-[#b91c1c] dark:text-[#fca5a5]",
  orange: "bg-[#fb923c]/15 text-[#c2410c] dark:text-[#fdba74]",
  green: "bg-[#4ade80]/15 text-[#15803d] dark:text-[#86efac]",
  blue: "bg-[#60a5fa]/15 text-[#1d4ed8] dark:text-[#93c5fd]",
  purple: "bg-[#c084fc]/15 text-[#7e22ce] dark:text-[#d8b4fe]",
};

/** A coloured pill, as results show them; also for an app's own lists. */
export const TonePill = <M>(h: Html.H<M>, pill: Pill) =>
  h.span
    .class("h-5 shrink-0 rounded-[5px] px-1.5 text-xs leading-5", tones[pill.tone])
    .children(pill.text);

const leadIcons = {
  page: File01Icon,
  action: PlusSignSquareIcon,
  record: Tag01Icon,
  search: Search01Icon,
} as const;

const LeadIcon = <M>(h: Html.H<M>, item: Item) => {
  if (typeof item.thumb === "string") {
    return h.img
      .attrs({ src: item.thumb, alt: "", loading: "lazy" })
      .class("size-8 shrink-0 rounded-md bg-nested object-cover");
  }
  const icon =
    item.lead === "condition" ? (item.selected ? Tick02Icon : Add01Icon) : leadIcons[item.lead];
  return h.span
    .class("grid size-8 shrink-0 place-items-center rounded-md bg-nested text-muted-foreground")
    .children(Icon(h, icon, { className: "size-4" }));
};

const dropdown = OmnibarDef.fragment(
  (h, model: OmnibarModel, items: ReadonlyArray<Item>, page: PageSearch | null) => {
    const { id, big, searching } = h.props;
    const labels = labelsOf(h.props);
    const active = activeIndex(h.props, model);
    const rows = items.flatMap((item, index) => [
      (index === 0 || items[index - 1]?.section !== item.section) &&
        h.p.class("m-0 px-2.5 pt-2.5 pb-1 text-xs font-medium text-faint").children(item.section),
      (index === active ? h.button.ref(ActiveRow) : h.button)
        .key(item.key)
        .attrs({
          type: "button",
          role: "option",
          id: `${id}-item-${index}`,
          "aria-selected": index === active ? "true" : "false",
        })
        .on("click", ({ meta, ctrl }) =>
          OmnibarMessage.ClickedItem({ index, isNewTab: meta || ctrl }),
        )
        .on("pointerenter", OmnibarMessage.HoveredItem({ index }))
        .class(
          `${bare} flex min-h-11 w-full items-center gap-2.5 rounded-md px-2 text-left text-sm`,
          index === active ? "bg-nested" : "bg-transparent",
        )
        .children(
          LeadIcon(h, item),
          h.span
            .class("flex min-w-0 flex-1 items-center gap-2")
            .children(
              h.span.class("truncate").children(item.label),
              ...(item.pills ?? []).slice(0, 4).map((pill) => TonePill(h, pill)),
            ),
          h.span
            .class("hidden max-w-[40%] shrink-0 truncate text-xs text-faint sm:block")
            .children(item.meta),
        ),
    ]);
    return h.div
      .attrs({ role: "listbox", id: `${id}-listbox`, "aria-label": labels.results })
      .class(
        big
          ? "mt-3 box-border min-h-0 overflow-y-auto rounded-xl bg-surface p-1.5 inset-shadow-lit"
          : "absolute top-full right-0 left-0 z-40 mt-1.5 box-border max-h-[min(32rem,70dvh)] overflow-y-auto rounded-xl bg-raised p-1.5 inset-shadow-lit shadow-overlay",
      )
      .children(
        ...(items.length > 0
          ? rows
          : [
              h.p
                .attr("role", "status")
                .class("m-0 px-2.5 py-3 text-sm text-muted-foreground")
                .children(searching ? labels.searching : labels.nothingFound),
            ]),
        h.p
          .class(
            "mx-0 mt-1 mb-0 hidden border-t border-background/60 px-2.5 pt-2 pb-1 text-xs text-muted-foreground md:block",
          )
          .children(page ? labels.pageKeys : labels.globalKeys),
      );
  },
);

const picker = OmnibarDef.fragment((h, model: OmnibarModel, page: PageSearch) => {
  const labels = labelsOf(h.props);
  const shown = page.conditions.filter(
    (condition) => model.group === "all" || model.group === condition.key,
  );
  return h.div
    .attrs({ role: "dialog", "aria-label": labels.filterConditions })
    .class(
      "absolute top-full right-0 z-40 mt-1.5 w-[min(25rem,calc(100vw-1.5rem))] rounded-xl bg-raised inset-shadow-lit shadow-overlay",
    )
    .children(
      h.div.class("flex items-center justify-between gap-2 px-3 pt-3").children(
        h.h2.class("m-0 text-sm font-semibold").children(labels.addCondition),
        h.button
          .attrs({ type: "button", "aria-label": labels.closeFilters })
          .on("click", OmnibarMessage.RequestedClose())
          .class(
            "m-0 grid size-8 place-items-center rounded-md border-0 bg-nested p-0 text-inherit hover:text-foreground",
          )
          .children(Icon(h, Cancel01Icon, { className: "size-4" })),
      ),
      h.div
        .attrs({ role: "group", "aria-label": labels.conditionFields })
        .class("flex flex-wrap gap-1 px-3 pt-2.5 pb-2")
        .children(
          [{ key: "all", label: labels.allConditions }, ...page.conditions].map((condition) =>
            h.button
              .attrs({
                type: "button",
                "aria-pressed": model.group === condition.key ? "true" : "false",
              })
              .on("click", OmnibarMessage.ClickedGroup({ group: condition.key }))
              .class(segment(model.group === condition.key))
              .children(condition.label),
          ),
        ),
      h.div.class("max-h-80 overflow-y-auto border-t border-background/60 p-1.5").children(
        shown.flatMap((condition) =>
          condition.options.map((option) =>
            h.button
              .attrs({ type: "button", "aria-pressed": option.selected ? "true" : "false" })
              .on(
                "click",
                OmnibarMessage.ClickedConditionOption({ key: condition.key, value: option.value }),
              )
              .class(
                `${bare} flex min-h-10 w-full items-center gap-2.5 rounded-md bg-transparent px-2.5 text-left text-sm hover:bg-nested`,
              )
              .children(
                Icon(h, Tick02Icon, {
                  className: Html.classNames("size-4", !option.selected && "invisible"),
                }),
                fill(labels.conditionOption, {
                  condition: condition.label,
                  option: option.label,
                }),
                h.span
                  .class("ml-auto font-mono text-xs text-faint")
                  .children(`${condition.key}:${option.value}`),
              ),
          ),
        ),
      ),
      h.p
        .class("m-0 border-t border-background/60 px-3 py-2.5 text-xs text-muted-foreground")
        .children(labels.conditionsHint),
    );
});

export const Omnibar = OmnibarDef.make({
  init: () => closed,
  update: {
    FocusedInput: ($) => $.evolve({ open: true }),
    RequestedFocus: ($) => $.evolve({ open: true }).run(focusInput),
    RequestedClose: ($) => $.evolve({ open: false, picker: false, highlight: -1 }),
    PressedKey: pressedKey,
    UpdatedText: ($, { text }) =>
      activePage($.props, $.model)
        ? $.evolve({ open: true, highlight: -1 }).emit(OmnibarEvents.ChangedText({ text }))
        : $.props.live === true && $.props.records !== false
          ? $.evolve({ query: text, searched: text.trim(), open: true, highlight: -1 }).emit(
              OmnibarEvents.SearchedRecords({ query: text.trim() }),
            )
          : $.evolve({ query: text, open: true, highlight: -1 }),
    ClickedItem: run,
    HoveredItem: ($, { index }) => $.evolve({ highlight: index }),
    ClickedFilterButton: ($) => $.evolve({ picker: !$.model.picker, open: false }),
    ClickedGroup: ($, { group }) => $.evolve({ group }),
    ClickedConditionOption: ($, { key, value }) =>
      $.emit(OmnibarEvents.PickedCondition({ key, value, text: $.props.page?.text ?? "" })),
    ClickedRemoveFilter: ($, { key }) => $.emit(OmnibarEvents.RemovedFilter({ key })),
    ClickedDropScope: ($) =>
      $.evolve({ global: true, query: "", highlight: -1, open: true }).run(focusInput),
  },
  subscriptions: ({ props }) => [
    props.shortcut !== false &&
      HtmlSubscription.keySequences([{ key: "/", message: OmnibarMessage.RequestedFocus() }]),
    // Keyed on the value, so the one-message Stream runs again only when the value changes.
    props.focusRequest !== undefined &&
      props.focusRequest !== 0 &&
      Subscription.make("focus", props.focusRequest, () =>
        Stream.make(OmnibarMessage.RequestedFocus()),
      ),
  ],
  view: (h, model) => {
    const { id, big } = h.props;
    const labels = labelsOf(h.props);
    const page = activePage(h.props, model);
    const text = page ? page.text : model.query;
    const items = itemsOf(h.props, model);
    const active = activeIndex(h.props, model);
    // Home's big bar lists its results under it all the time; the header's drops down.
    const showsDropdown =
      big || (model.open && !model.picker && (text.trim() !== "" || page === null));
    // A big bar in a box of capped height, such as the palette's, scrolls only its results.
    return h.div
      .class("relative min-w-0 flex-1", big ? "flex min-h-0 flex-col" : "max-w-3xl")
      .children(
        h.div
          .class(
            "relative z-40 box-border flex min-w-0 flex-wrap items-center gap-1.5 rounded-lg bg-surface pr-1 pl-3 focus-within:ring-2 focus-within:ring-ring/50",
            big ? "min-h-14 py-1.5 pr-1.5" : "min-h-9 py-1",
          )
          .children(
            Icon(h, Search01Icon, { className: "size-[18px] text-muted-foreground" }),
            ...(page
              ? [
                  Chip(h, {
                    label: page.scope,
                    onRemove: OmnibarMessage.ClickedDropScope(),
                    removeLabel: fill(labels.dropScope, { scope: page.scope }),
                    scope: true,
                  }),
                  ...page.filters.map((filter) =>
                    Chip(h, {
                      label: filter.label,
                      onRemove: OmnibarMessage.ClickedRemoveFilter({ key: filter.key }),
                      removeLabel: fill(labels.removeFilter, { filter: filter.label }),
                    }),
                  ),
                ]
              : []),
            h.label
              .attr("for", `${id}-input`)
              .class("sr-only")
              .children(
                page ? fill(labels.searchScope, { scope: page.scope }) : labels.searchEverything,
              ),
            h.input
              .ref(Input)
              .attrs({
                id: `${id}-input`,
                type: "search",
                placeholder: page ? page.placeholder : h.props.placeholder,
                autocomplete: "off",
                role: "combobox",
                "aria-expanded": showsDropdown ? "true" : "false",
                "aria-controls": `${id}-listbox`,
                "aria-activedescendant":
                  showsDropdown && active >= 0 && active < items.length
                    ? `${id}-item-${active}`
                    : undefined,
              })
              .value(text)
              .on("focus", OmnibarMessage.FocusedInput())
              .on("input", ({ value }) => OmnibarMessage.UpdatedText({ text: value }))
              // Control+Backspace deletes a word, not a filter, and a key pressed while an input
              // method composes text belongs to it: Enter there only confirms the text.
              .on(
                "keydown",
                ({ key, ctrl, meta, composing }) =>
                  !(ctrl && key === "Backspace") && !composing && handlesKey(h.props, model, key)
                    ? OmnibarMessage.PressedKey({ key, isNewTab: meta || ctrl })
                    : undefined,
                { preventDefault: true },
              )
              .class(
                "m-0 h-7 min-w-24 flex-1 border-0 bg-transparent p-0 [font-family:inherit] text-inherit outline-none placeholder:text-faint placeholder:opacity-100 [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:appearance-none",
                big ? "text-base" : "text-sm",
              ),
            h.props.shortcut !== false &&
              h.span
                .attr("title", labels.slashHint)
                .class("hidden lg:contents")
                .children(Kbd(h, ["/"])),
            page !== null &&
              page.conditions.length > 0 &&
              h.button
                .attrs({ type: "button", "aria-expanded": model.picker ? "true" : "false" })
                .on("click", OmnibarMessage.ClickedFilterButton())
                .class(
                  `${bare} flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[0.8125rem] leading-[inherit] font-medium hover:bg-nested`,
                  model.picker ? "bg-nested" : "bg-raised",
                )
                .children(Icon(h, Add01Icon, { className: "size-4" }), labels.filter),
          ),
        !big &&
          (model.open || model.picker) &&
          h.div.on("click", OmnibarMessage.RequestedClose()).class("fixed inset-0 z-30"),
        showsDropdown && dropdown(h, model, items, page),
        page !== null && model.picker && picker(h, model, page),
      );
  },
});
