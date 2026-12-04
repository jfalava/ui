import Add01Icon from "@hugeicons/core-free-icons/Add01Icon";
import ArrowLeft01Icon from "@hugeicons/core-free-icons/ArrowLeft01Icon";
import FloppyDiskIcon from "@hugeicons/core-free-icons/FloppyDiskIcon";
import Loading03Icon from "@hugeicons/core-free-icons/Loading03Icon";
import Redo02Icon from "@hugeicons/core-free-icons/Redo02Icon";
import SidebarRightIcon from "@hugeicons/core-free-icons/SidebarRightIcon";
import Undo02Icon from "@hugeicons/core-free-icons/Undo02Icon";
import { Data, Match, Predicate, Schema } from "effect";
import { UiSchema } from "effect/ui";
import type { View } from "effect/ui";
import { Html } from "effect/ui/html";
import { AlertDialog } from "effect/ui/kit";

import type * as History from "./history.ts";
import { ShortcutHint, labelOf, resolveMod } from "./hotkeys.ts";
import type { Binding, HotkeyChord } from "./hotkeys.ts";
import { Icon, segment } from "./parts.ts";
import type { IconData } from "./parts.ts";

export * as History from "./history.ts";

/**
 * Folio: a full-window writer for one record, with its own undo history. A bar on top (back,
 * Undo and Redo from the History, a slot such as a language tray, page tools, Details, Save),
 * the document column, a settings panel beside it, and on phones a bottom bar with Cancel and
 * Save. The page owns the draft, the History and the save: Folio draws them and validates.
 *
 * Every view is a plain function of the page's state, so the writer lives in the page's Model
 * and its Messages, and an undo is one Message the page applies with `History.travel`.
 */

// Children and slots are type parameters, never `View.Children<M>` annotations: an annotation
// erases what a child requires, so a page could not place a component that runs a Command.
/** What one slot takes: a child, text, nothing, or several of them. */
type Slot<M> = View.Children<M>[number] | View.Children<M>;

// UNDO

/** The keys Undo and Redo take; the first of each is the one the bar shows. */
export const historyKeys = {
  undo: ["Mod+Z"],
  redo: ["Mod+Shift+Z", "Control+Y"],
} as const satisfies Readonly<Record<"undo" | "redo", ReadonlyArray<HotkeyChord>>>;

/**
 * Undo and Redo everywhere in the writer, inputs included, for `Hotkeys.stream`: the browser's
 * own undo cannot follow values the view rewrites, so each writer keeps its own history.
 */
export const historyBindings = <M>(undo: M, redo: M): ReadonlyArray<Binding<M>> => [
  ...historyKeys.undo.map((keys) => ({
    keys,
    whileTyping: "Allow" as const,
    mapEvent: () => undo,
  })),
  ...historyKeys.redo.map((keys) => ({
    keys,
    whileTyping: "Allow" as const,
    mapEvent: () => redo,
  })),
];

// SAVING

export const SaveState = UiSchema.TaggedEnum({
  Idle: {},
  Saving: {},
  Invalid: { fieldErrors: Schema.Record(Schema.String, Schema.String) },
  Failed: { error: Schema.String },
});
export type SaveState = typeof SaveState.Type;

/** The errors to show beside each field: the last refused submit's, or none. */
export const fieldErrorsOf = (save: SaveState): Readonly<Record<string, string>> =>
  Predicate.isTagged(save, "Invalid") ? save.fieldErrors : {};

/** A validated input: its decoded value, or the message for each refused field. */
export type Validated<A> = Data.TaggedEnum<{
  Valid: { readonly value: A };
  Invalid: { readonly fieldErrors: Readonly<Record<string, string>> };
}>;

interface ValidatedDefinition extends Data.TaggedEnum.WithGenerics<1> {
  readonly taggedEnum: Validated<this["A"]>;
}

export const Validated = Data.taggedEnum<ValidatedDefinition>();

/**
 * Validates an input against a request schema. Field errors are keyed by the first path
 * segment (`form` when the issue has no path), keeping the first message per field. The schema
 * must decode synchronously.
 */
export const validate = <A, I>(schema: Schema.Codec<A, I>) => {
  const check = Schema.toStandardSchemaV1(schema)["~standard"].validate;
  return (input: unknown): Validated<A> => {
    const result = check(input);
    if (result instanceof Promise) {
      throw new Error("Folio validation must be synchronous");
    }
    if (!result.issues) {
      return Validated.Valid({ value: result.value });
    }
    const fieldErrors: Record<string, string> = {};
    for (const issue of result.issues) {
      const [first] = issue.path ?? [];
      const key = String(typeof first === "object" && first !== null ? first.key : (first ?? ""));
      fieldErrors[key || "form"] ??= issue.message;
    }
    return Validated.Invalid({ fieldErrors });
  };
};

/**
 * The save state after an edit or an undo. After a refused submit every change re-validates, so
 * fixed fields clear their errors; a failed save goes back to idle.
 */
export const revalidate = (save: SaveState, check: () => Validated<unknown>): SaveState =>
  Match.valueTags(save, {
    Failed: () => SaveState.Idle(),
    Invalid: () =>
      Match.valueTags(check(), {
        Valid: () => SaveState.Idle(),
        Invalid: ({ fieldErrors }) => SaveState.Invalid({ fieldErrors }),
      }),
    Idle: () => save,
    Saving: () => save,
  });

// CONTROLS

const buttonBase =
  "inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors outline-none select-none focus-visible:ring-2 focus-visible:ring-ring/60 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none";
const secondary =
  "bg-secondary text-secondary-foreground hover:bg-nested aria-pressed:bg-nested aria-pressed:text-foreground aria-pressed:hover:bg-raised";
const success = "bg-success text-success-foreground hover:bg-success/85";
const linkButton = "inline-flex items-center justify-center gap-2 rounded-md px-3.5 font-medium";

const toolIcon = <M>(h: Html.H<M>, data: IconData, className = "") =>
  Icon(h, data, { className: Html.classNames("size-[18px]", className), strokeWidth: 1.8 });

/**
 * A toolbar control: an icon on a filled square, named by its tooltip and accessible label
 * (with the shortcut, if any). `text` shows beside the icon from `xl`.
 */
export const ToolButton = <M>(
  h: Html.H<M>,
  config: Readonly<{
    label: string;
    icon: IconData;
    text?: string;
    onClick: M;
    /** Such as `Mod+Shift+Z`, with `Mod` for ⌘ or Ctrl. */
    shortcut?: HotkeyChord | undefined;
    isPressed?: boolean;
    isDisabled?: boolean;
    attrs?: Readonly<Record<string, string | undefined>>;
    /** Such as `max-md:hidden` for a tool phones do without. */
    className?: string;
  }>,
) =>
  h.button
    .attrs({
      type: "button",
      "aria-label": config.label,
      title:
        config.shortcut === undefined
          ? config.label
          : `${config.label} (${labelOf(config.shortcut)})`,
      "aria-keyshortcuts": config.shortcut === undefined ? undefined : resolveMod(config.shortcut),
      "aria-pressed":
        config.isPressed === undefined ? undefined : config.isPressed ? "true" : "false",
      ...config.attrs,
    })
    .disabled(config.isDisabled ?? false)
    .on("click", config.onClick)
    .class(
      buttonBase,
      secondary,
      "size-9",
      config.text !== undefined && "xl:w-auto xl:gap-2 xl:px-3",
      config.className,
    )
    .children(
      toolIcon(h, config.icon),
      config.text !== undefined && h.span.class("hidden xl:inline").children(config.text),
      config.text !== undefined &&
        config.shortcut !== undefined &&
        ShortcutHint(h, config.shortcut, "muted", "xl"),
    );

/**
 * A link drawn as a toolbar control, such as to the published page: an icon named by its
 * tooltip and accessible label, opened in a new tab.
 */
export const ToolLink = <M>(
  h: Html.H<M>,
  config: Readonly<{ label: string; icon: IconData; href: string; className?: string }>,
) =>
  h.a
    .attrs({
      href: config.href,
      target: "_blank",
      rel: "noopener",
      "aria-label": config.label,
      title: config.label,
    })
    .class(buttonBase, secondary, "size-9", config.className)
    .children(toolIcon(h, config.icon));

/**
 * A segmented selector: one pressed option among a few, or none while a required choice is still
 * to be made. Phones get two columns, so four options never overflow.
 */
export const Segmented = <M, Value extends string>(
  h: Html.H<M>,
  config: Readonly<{
    label: string;
    options: ReadonlyArray<readonly [Value, string]>;
    current: Value | undefined;
    onChange: (value: Value) => M;
  }>,
) =>
  h.div
    .attrs({ role: "group", "aria-label": config.label })
    .class(
      "relative flex gap-1 rounded-lg bg-raised p-1 max-sm:grid max-sm:w-full max-sm:grid-cols-2",
    )
    .children(
      config.options.map(([value, text]) =>
        h.button
          .key(value)
          .attrs({ type: "button", "aria-pressed": value === config.current ? "true" : "false" })
          .on("click", config.onChange(value))
          .class(segment(value === config.current))
          .children(text),
      ),
    );

// BARS

export type Save = Readonly<{
  /** The id of the `Screen`'s form, which Save submits. */
  formId: string;
  label: string;
  isSaving: boolean;
  /** Create, with a plus, in place of Save with a floppy disk. */
  isNew: boolean;
  /** The app's save shortcut, for the tooltip and hint; Folio does not bind it. */
  shortcut?: HotkeyChord;
}>;

export type BarConfig<
  M,
  Tray extends Slot<M> = undefined,
  Tools extends View.Children<M> = [],
> = Readonly<{
  back: Readonly<{ href: string; label: string }>;
  /** Undo and Redo are enabled while the History has a step that way. */
  history: Readonly<{ state: History.History<unknown>; onUndo: M; onRedo: M }>;
  isDirty: boolean;
  isBusy: boolean;
  /** Centred in the bar from `lg`, such as a language tray; give it to `PhoneBar` too. */
  tray?: Tray;
  /** Page-specific controls before Details and Save, such as a `ToolLink` to the public page. */
  tools?: Tools;
  settings?: Readonly<{
    isOpen: boolean;
    onToggle: M;
    panelId: string;
    label: string;
    shortcut?: HotkeyChord;
    attrs?: Readonly<Record<string, string | undefined>>;
  }>;
  save: Save;
}>;

const saveText = (save: Save) => (save.isSaving ? "Saving…" : save.isNew ? "Create" : "Save");

const saveButton = <M>(h: Html.H<M>, save: Save, isBusy: boolean) =>
  h.button
    .attrs({
      type: "submit",
      form: save.formId,
      "aria-label": save.label,
      title:
        save.isSaving || save.shortcut === undefined
          ? save.label
          : `${save.label} (${labelOf(save.shortcut)})`,
      "aria-keyshortcuts": save.shortcut === undefined ? undefined : resolveMod(save.shortcut),
    })
    .disabled(isBusy)
    .class(buttonBase, success, "size-9 max-md:hidden xl:w-auto xl:gap-2 xl:px-3")
    .children(
      save.isSaving
        ? toolIcon(h, Loading03Icon, "animate-spin")
        : toolIcon(h, save.isNew ? Add01Icon : FloppyDiskIcon),
      h.span.class("hidden xl:inline").children(saveText(save)),
      !save.isSaving &&
        save.shortcut !== undefined &&
        ShortcutHint(h, save.shortcut, "onFill", "xl"),
    );

const barClass =
  "sticky top-0 z-20 flex h-14 items-center gap-1.5 bg-background/90 px-3 backdrop-blur md:px-4";

const backLink = <M>(h: Html.H<M>, back: Readonly<{ href: string; label: string }>) =>
  h.a
    .attr("href", back.href)
    .class(
      "flex h-9 items-center gap-1 rounded-md bg-secondary pr-3 pl-1.5 text-sm font-medium hover:bg-nested",
    )
    .children(toolIcon(h, ArrowLeft01Icon), back.label);

/**
 * The bar of a full-window record nothing types into, such as a moderated comment: only the
 * back link, since each of its actions saves at once.
 */
export const ReaderBar = <M>(h: Html.H<M>, back: Readonly<{ href: string; label: string }>) =>
  h.header.class(barClass).children(backLink(h, back));

/** The writer's bar: back, Undo and Redo, Edited, the tray, the page's tools, Details and Save. */
export const Bar = <M, Tray extends Slot<M> = undefined, Tools extends View.Children<M> = []>(
  h: Html.H<M>,
  config: BarConfig<M, Tray, Tools>,
) =>
  h.header.class(barClass).children(
    backLink(h, config.back),
    ToolButton(h, {
      label: "Undo",
      icon: Undo02Icon,
      onClick: config.history.onUndo,
      shortcut: historyKeys.undo[0],
      isDisabled: config.history.state.past.length === 0 || config.isBusy,
    }),
    ToolButton(h, {
      label: "Redo",
      icon: Redo02Icon,
      onClick: config.history.onRedo,
      shortcut: historyKeys.redo[0],
      isDisabled: config.history.state.future.length === 0 || config.isBusy,
    }),
    // As a macOS title bar says it: quiet, beside the document, not a warning.
    config.isDirty && h.span.class("hidden px-1 text-sm text-faint sm:inline").children("Edited"),
    h.div.class("hidden flex-1 justify-center lg:flex").children(config.tray),
    h.div.class("flex-1 lg:hidden"),
    config.tools,
    config.settings !== undefined &&
      ToolButton(h, {
        label: config.settings.label,
        text: "Details",
        icon: SidebarRightIcon,
        onClick: config.settings.onToggle,
        shortcut: config.settings.shortcut,
        isPressed: config.settings.isOpen,
        attrs: { "aria-controls": config.settings.panelId, ...config.settings.attrs },
      }),
    saveButton(h, config.save, config.isBusy),
  );

/** Phones: the tray and Cancel and Save sit at the bottom of the screen. */
export const PhoneBar = <M, Tray extends Slot<M> = undefined>(
  h: Html.H<M>,
  config: Readonly<{ tray?: Tray; cancelHref: string; save: Save; isBusy: boolean }>,
) =>
  h.div
    .attr("data-action-bar", "")
    .class(
      "fixed inset-x-0 bottom-0 z-30 space-y-2 bg-surface px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden",
    )
    .children(
      config.tray,
      h.div
        .class("grid grid-cols-2 gap-2")
        .children(
          h.a
            .attr("href", config.cancelHref)
            .class(linkButton, secondary, "h-9 text-sm")
            .children("Cancel"),
          h.button
            .attrs({ type: "submit", form: config.save.formId, "aria-label": config.save.label })
            .disabled(config.isBusy)
            .class(buttonBase, success, "h-9 px-3.5")
            .children(saveText(config.save)),
        ),
    );

// THE DOCUMENT

/** The readable column. */
export const DocumentColumn = <M, C extends View.Children<M>>(h: Html.H<M>, children: C) =>
  h.article
    .class("mx-auto w-full max-w-[45rem] px-5 pt-6 pb-40 md:pt-10 md:pb-24")
    .children(children);

/** A borderless field that reads as the document's own text. */
export const bare =
  "w-full resize-none overflow-hidden bg-transparent outline-none placeholder:text-faint";

/** The document's title: one line of large serif text; Enter cannot break it. */
export const TitleField = <M>(
  h: Html.H<M>,
  config: Readonly<{
    id: string;
    label: string;
    value: string;
    placeholder: string;
    onInput: (value: string) => M;
    /** Why the title was refused, from the last submit. */
    error?: string | undefined;
  }>,
) =>
  h.div.children(
    h.label.attr("for", config.id).class("sr-only").children(config.label),
    h.textarea
      .attrs({
        id: config.id,
        rows: "1",
        placeholder: config.placeholder,
        "aria-describedby": config.error === undefined ? undefined : `${config.id}-error`,
        "aria-invalid": config.error === undefined ? undefined : "true",
      })
      .value(config.value)
      // Enter adds nothing: with no Message for it, the host puts the title back as it was.
      // A pasted line end becomes a space.
      .on("input", ({ value, inputType }) =>
        inputType === "insertLineBreak" ? undefined : config.onInput(value.replaceAll("\n", " ")),
      )
      .class(
        bare,
        "field-sizing-content font-serif text-[2.25rem] leading-[1.15] font-bold tracking-tight md:text-[2.5rem]",
      ),
    config.error !== undefined &&
      h.p
        .attrs({ id: `${config.id}-error`, role: "alert" })
        .class("mt-1 font-sans text-sm text-destructive")
        .children(config.error),
  );

/** The document's lead under its title: a plain-text paragraph in muted serif that grows. */
export const LeadField = <M>(
  h: Html.H<M>,
  config: Readonly<{
    id: string;
    label: string;
    value: string;
    placeholder: string;
    onInput: (value: string) => M;
  }>,
) =>
  h.div.children(
    h.label.attr("for", config.id).class("sr-only").children(config.label),
    h.textarea
      .attrs({ id: config.id, rows: "1", placeholder: config.placeholder })
      .value(config.value)
      .on("input", ({ value }) => config.onInput(value))
      .class(
        bare,
        "field-sizing-content mt-3 font-serif text-[1.1875rem] leading-relaxed text-muted-foreground",
      ),
  );

/**
 * A record's own fields in the document, under its title: a titled card of labelled inputs.
 * Settings that only change how or where it shows go to the settings panel.
 */
export const FieldSection = <M, C extends View.Children<M>>(
  h: Html.H<M>,
  title: string,
  children: C,
) =>
  h.section
    .attr("aria-label", title)
    .class("mt-8 space-y-4 rounded-xl bg-surface p-4 font-sans inset-shadow-lit")
    .children(h.h2.class("text-xs font-medium text-faint").children(title), children);

const labelClass = "flex items-center gap-2 text-sm leading-none font-medium select-none";

const fieldClass =
  "w-full min-w-0 rounded-md bg-raised px-3 transition-colors outline-none placeholder:text-faint hover:bg-nested focus-visible:bg-nested focus-visible:ring-2 focus-visible:ring-ring/60 aria-invalid:ring-2 aria-invalid:ring-destructive/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50";

/** Body text for a field, or monospace for code such as JSON. */
const fieldText = (isMono: boolean | undefined) =>
  isMono === true ? "font-mono text-[0.8125rem]" : "text-base md:text-sm";

type FieldConfig<M> = Readonly<{
  id: string;
  label: string;
  value: string;
  onInput: (value: string) => M;
  description?: string;
  placeholder?: string;
  /** Hides the label, for a field its section already names. */
  isLabelHidden?: boolean;
  /** Why the value was refused, from the last submit. */
  error?: string | undefined;
  isDisabled?: boolean;
  /** Monospace, for code such as JSON. */
  isMono?: boolean;
}>;

const described = <M>(h: Html.H<M>, config: FieldConfig<M>) => [
  config.description !== undefined &&
    h.span
      .attr("id", `${config.id}-description`)
      .class("text-sm text-muted-foreground")
      .children(config.description),
  config.error !== undefined &&
    h.p
      .attrs({ id: `${config.id}-error`, role: "alert" })
      .class("text-sm text-destructive")
      .children(config.error),
];

/** The ids that describe a field: its description and its error. */
const describedBy = <M>(config: FieldConfig<M>) =>
  [
    config.description === undefined ? undefined : `${config.id}-description`,
    config.error === undefined ? undefined : `${config.id}-error`,
  ]
    .filter((id) => id !== undefined)
    .join(" ") || undefined;

const fieldLabel = <M>(h: Html.H<M>, config: FieldConfig<M>) =>
  h.label
    .attr("for", config.id)
    .class(config.isLabelHidden === true ? "sr-only" : labelClass)
    .children(config.label);

/** A labelled text input (or `type`, such as `email`), for `FieldSection` and `SettingsPanel`. */
export const TextField = <M>(h: Html.H<M>, config: FieldConfig<M> & Readonly<{ type?: string }>) =>
  h.div.class("flex w-full flex-col gap-1.5").children(
    fieldLabel(h, config),
    h.input
      .attrs({
        id: config.id,
        type: config.type ?? "text",
        placeholder: config.placeholder,
        "aria-describedby": describedBy(config),
        "aria-invalid": config.error === undefined ? undefined : "true",
      })
      .disabled(config.isDisabled ?? false)
      .value(config.value)
      .on("input", ({ value }) => config.onInput(value))
      .class(fieldClass, "h-9 py-1", fieldText(config.isMono)),
    ...described(h, config),
  );

/** A labelled multi-line field that grows with its text. */
export const TextareaField = <M>(h: Html.H<M>, config: FieldConfig<M>) =>
  h.div.class("flex w-full flex-col gap-1.5").children(
    fieldLabel(h, config),
    h.textarea
      .attrs({
        id: config.id,
        placeholder: config.placeholder,
        "aria-describedby": describedBy(config),
        "aria-invalid": config.error === undefined ? undefined : "true",
      })
      .disabled(config.isDisabled ?? false)
      .value(config.value)
      .on("input", ({ value }) => config.onInput(value))
      .class(
        fieldClass,
        "field-sizing-content min-h-20 resize-y py-2.5 leading-relaxed",
        fieldText(config.isMono),
      ),
    ...described(h, config),
  );

// SETTINGS AND SCREEN

/** The settings side panel; full-screen with a Close button on phones. */
export const SettingsPanel = <M, C extends View.Children<M>>(
  h: Html.H<M>,
  config: Readonly<{ id: string; title: string; onClose: M; children: C }>,
) =>
  h.div
    .attr("id", config.id)
    .class(
      "fixed inset-0 z-40 overflow-y-auto bg-background p-3 md:sticky md:inset-auto md:top-14 md:z-auto md:h-[calc(100dvh-3.5rem)] md:w-80 md:shrink-0 md:bg-transparent md:p-0 md:pr-3 md:pb-3",
    )
    .children(
      h.div
        .class("mb-2 flex items-center justify-between md:hidden")
        .children(
          h.h2.class("text-base font-semibold").children(config.title),
          h.button
            .attr("type", "button")
            .on("click", config.onClose)
            .class(buttonBase, secondary, "h-9 px-3.5")
            .children("Close"),
        ),
      h.aside
        .attr("aria-label", config.title)
        .class(
          "min-w-0 space-y-1.5 rounded-xl bg-surface p-1.5 inset-shadow-lit xl:sticky xl:top-20",
        )
        .children(config.children),
    );

/**
 * The writer's screen: one form around the bar, the document and its settings, and the phone
 * bar. It carries `data-writing`, so the app's CSS can hide its own chrome while it shows.
 */
export const Screen = <
  M,
  BarSlot extends Slot<M>,
  DocumentSlot extends Slot<M>,
  SettingsSlot extends Slot<M>,
  PhoneBarSlot extends Slot<M>,
>(
  h: Html.H<M>,
  config: Readonly<{
    formId: string;
    label: string;
    onSubmit: M;
    isBusy: boolean;
    bar: BarSlot;
    document: DocumentSlot;
    settings: SettingsSlot;
    phoneBar: PhoneBarSlot;
  }>,
) =>
  h.form
    .attrs({ id: config.formId, "data-writing": "", "aria-label": config.label })
    .on("submit", config.onSubmit)
    .children(
      config.bar,
      h.fieldset
        .disabled(config.isBusy)
        .class(
          "min-w-0",
          // The document and its settings centre as one group, so the panel sits beside the
          // text; on very wide screens the document keeps its centre and the panel centres in
          // the space beside it.
          config.settings !== undefined &&
            "md:flex md:items-start md:justify-center md:[&>article]:mx-0 md:[&>article]:min-w-0 min-[112rem]:grid min-[112rem]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] min-[112rem]:[&>article]:col-start-2 min-[112rem]:[&>article]:w-screen min-[112rem]:[&>*:last-child]:col-start-3 min-[112rem]:[&>*:last-child]:justify-self-center",
        )
        .children(config.document, config.settings),
      config.phoneBar,
    );

/** Asks before leaving throws away unsaved work, such as a navigation the page held. */
export const DiscardDialog = <M>(
  h: Html.H<M>,
  config: Readonly<{ open: boolean; noun: string; onClose: M; onConfirm: M }>,
) =>
  AlertDialog(h, {
    key: "discard",
    props: { open: config.open },
    onEmit: {
      RequestedOpen: () => undefined,
      RequestedClose: () => config.onClose,
      Settled: () => undefined,
    },
    // The view needs one element even while the portal is closed.
    view: (dialog) =>
      h.div.class("contents").children(
        dialog.portal(h.div)?.children(
          dialog.backdrop(h.div)?.class("fixed inset-0 z-50 bg-black/75"),
          dialog
            .viewport(h.div)
            .class("fixed inset-0 z-50 grid place-items-center p-4")
            .children(
              dialog
                .popup(h.div)
                .class(
                  "relative max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-xl bg-surface p-5 outline-none inset-shadow-lit",
                )
                .children(
                  dialog
                    .title(h.h2)
                    .class("text-lg font-semibold")
                    .children("Discard unsaved changes?"),
                  dialog
                    .description(h.p)
                    .children(`This ${config.noun} has changes that are not saved.`),
                  h.div
                    .class("flex justify-end gap-2")
                    .children(
                      dialog
                        .initialFocus(dialog.close(h.button))
                        .attr("type", "button")
                        .class(
                          "h-9 rounded-md bg-raised px-3.5 text-sm font-medium hover:bg-nested",
                        )
                        .children("Keep editing"),
                      h.button
                        .attr("type", "button")
                        .on("click", config.onConfirm)
                        .class(
                          buttonBase,
                          "h-9 bg-destructive/25 px-3.5 text-destructive hover:bg-destructive/35",
                        )
                        .children("Discard"),
                    ),
                ),
            ),
        ),
      ),
  });
