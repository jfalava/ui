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
import type { Html } from "effect/ui/html";
import { AlertDialog } from "effect/ui/kit";

import type * as History from "./history.ts";
import { ShortcutHint, labelOf, resolveMod } from "./hotkeys.ts";
import type { Binding, HotkeyChord } from "./hotkeys.ts";
import { Icon, flag, visuallyHidden } from "./parts.ts";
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

/**
 * A toolbar control: `button.ui-folio-tool`, an icon (`.ui-folio-tool-icon`) named by its tooltip
 * and accessible label (with the shortcut, if any), `aria-pressed` when it toggles. `text`
 * follows the icon in `.ui-folio-tool-text`, with the shortcut's hint after it.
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
    /** Such as a class that hides a tool phones do without. */
    className?: string;
  }>,
) =>
  h.button
    .class("ui-folio-tool", config.className)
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
    .children(
      Icon(h, config.icon, "ui-folio-tool-icon"),
      config.text !== undefined && h.span.class("ui-folio-tool-text").children(config.text),
      config.text !== undefined &&
        config.shortcut !== undefined &&
        ShortcutHint(h, config.shortcut, "muted"),
    );

/**
 * A link drawn as a toolbar control, such as to the published page: `a.ui-folio-tool`, an icon
 * named by its tooltip and accessible label, opened in a new tab.
 */
export const ToolLink = <M>(
  h: Html.H<M>,
  config: Readonly<{ label: string; icon: IconData; href: string; className?: string }>,
) =>
  h.a
    .class("ui-folio-tool", config.className)
    .attrs({
      href: config.href,
      target: "_blank",
      rel: "noopener",
      "aria-label": config.label,
      title: config.label,
    })
    .children(Icon(h, config.icon, "ui-folio-tool-icon"));

/**
 * A segmented selector, `.ui-folio-segmented` of `button.ui-segment`: one pressed option
 * (`aria-pressed`) among a few, or none while a required choice is still to be made.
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
    .class("ui-folio-segmented")
    .attrs({ role: "group", "aria-label": config.label })
    .children(
      config.options.map(([value, text]) =>
        h.button
          .key(value)
          .class("ui-segment")
          .attrs({ type: "button", "aria-pressed": value === config.current ? "true" : "false" })
          .on("click", config.onChange(value))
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
  /** In `.ui-folio-tray`, such as a language tray; give it to `PhoneBar` too. */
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

/** The bar's Save: `button.ui-folio-tool.ui-folio-save`, `data-saving` while it saves. */
const saveButton = <M>(h: Html.H<M>, save: Save, isBusy: boolean) =>
  h.button
    .class("ui-folio-tool", "ui-folio-save")
    .attrs({
      type: "submit",
      form: save.formId,
      "aria-label": save.label,
      title:
        save.isSaving || save.shortcut === undefined
          ? save.label
          : `${save.label} (${labelOf(save.shortcut)})`,
      "aria-keyshortcuts": save.shortcut === undefined ? undefined : resolveMod(save.shortcut),
      "data-saving": flag(save.isSaving),
    })
    .disabled(isBusy)
    .children(
      Icon(
        h,
        save.isSaving ? Loading03Icon : save.isNew ? Add01Icon : FloppyDiskIcon,
        "ui-folio-tool-icon",
      ),
      h.span.class("ui-folio-tool-text").children(saveText(save)),
      !save.isSaving && save.shortcut !== undefined && ShortcutHint(h, save.shortcut, "onFill"),
    );

const backLink = <M>(h: Html.H<M>, back: Readonly<{ href: string; label: string }>) =>
  h.a
    .class("ui-folio-back")
    .attr("href", back.href)
    .children(Icon(h, ArrowLeft01Icon, "ui-folio-tool-icon"), back.label);

/**
 * The bar of a full-window record nothing types into, such as a moderated comment: only the
 * back link (`a.ui-folio-back`) in `header.ui-folio-bar`, since each of its actions saves at once.
 */
export const ReaderBar = <M>(h: Html.H<M>, back: Readonly<{ href: string; label: string }>) =>
  h.header.class("ui-folio-bar").children(backLink(h, back));

/**
 * The writer's bar, `header.ui-folio-bar`: back (`a.ui-folio-back`), Undo and Redo, Edited
 * (`.ui-folio-edited`), the tray (`.ui-folio-tray`) and an empty `.ui-folio-spacer` for where the
 * tray is hidden, the page's tools, Details and Save.
 */
export const Bar = <M, Tray extends Slot<M> = undefined, Tools extends View.Children<M> = []>(
  h: Html.H<M>,
  config: BarConfig<M, Tray, Tools>,
) =>
  h.header.class("ui-folio-bar").children(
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
    config.isDirty && h.span.class("ui-folio-edited").children("Edited"),
    h.div.class("ui-folio-tray").children(config.tray),
    h.div.class("ui-folio-spacer"),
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

/**
 * The phones' bar, `.ui-folio-phone-bar` (`data-action-bar`): the tray, then
 * `.ui-folio-phone-actions` with Cancel (`a.ui-folio-cancel`) and Save
 * (`button.ui-folio-phone-save`). The app's CSS shows it in place of the bar's Save on phones.
 */
export const PhoneBar = <M, Tray extends Slot<M> = undefined>(
  h: Html.H<M>,
  config: Readonly<{ tray?: Tray; cancelHref: string; save: Save; isBusy: boolean }>,
) =>
  h.div
    .class("ui-folio-phone-bar")
    .attr("data-action-bar", "")
    .children(
      config.tray,
      h.div
        .class("ui-folio-phone-actions")
        .children(
          h.a.class("ui-folio-cancel").attr("href", config.cancelHref).children("Cancel"),
          h.button
            .class("ui-folio-phone-save")
            .attrs({ type: "submit", form: config.save.formId, "aria-label": config.save.label })
            .disabled(config.isBusy)
            .children(saveText(config.save)),
        ),
    );

// THE DOCUMENT

/** The readable column, `article.ui-folio-document`. */
export const DocumentColumn = <M, C extends View.Children<M>>(h: Html.H<M>, children: C) =>
  h.article.class("ui-folio-document").children(children);

/**
 * The document's title, `.ui-folio-title` around `textarea.ui-folio-title-input` (`aria-invalid`
 * with an error) and `p.ui-folio-error`. One line: Enter cannot break it.
 */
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
  h.div.class("ui-folio-title").children(
    h.label.attrs({ for: config.id, style: visuallyHidden }).children(config.label),
    h.textarea
      .class("ui-folio-title-input")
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
      ),
    config.error !== undefined &&
      h.p
        .class("ui-folio-error")
        .attrs({ id: `${config.id}-error`, role: "alert" })
        .children(config.error),
  );

/** The document's lead under its title: `.ui-folio-lead` around `textarea.ui-folio-lead-input`. */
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
  h.div.class("ui-folio-lead").children(
    h.label.attrs({ for: config.id, style: visuallyHidden }).children(config.label),
    h.textarea
      .class("ui-folio-lead-input")
      .attrs({ id: config.id, rows: "1", placeholder: config.placeholder })
      .value(config.value)
      .on("input", ({ value }) => config.onInput(value)),
  );

/**
 * A record's own fields in the document, under its title: `section.ui-folio-fields`, titled by
 * `h2.ui-folio-fields-title`, of labelled inputs. Settings that only change how or where it
 * shows go to the settings panel.
 */
export const FieldSection = <M, C extends View.Children<M>>(
  h: Html.H<M>,
  title: string,
  children: C,
) =>
  h.section
    .class("ui-folio-fields")
    .attr("aria-label", title)
    .children(h.h2.class("ui-folio-fields-title").children(title), children);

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
  /** Monospace, for code such as JSON: `data-mono` on the input. */
  isMono?: boolean;
}>;

const described = <M>(h: Html.H<M>, config: FieldConfig<M>) => [
  config.description !== undefined &&
    h.span
      .class("ui-folio-description")
      .attr("id", `${config.id}-description`)
      .children(config.description),
  config.error !== undefined &&
    h.p
      .class("ui-folio-error")
      .attrs({ id: `${config.id}-error`, role: "alert" })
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
  config.isLabelHidden === true
    ? h.label.attrs({ for: config.id, style: visuallyHidden }).children(config.label)
    : h.label.class("ui-folio-label").attr("for", config.id).children(config.label);

/**
 * A labelled text input (or `type`, such as `email`), for `FieldSection` and `SettingsPanel`:
 * `.ui-folio-field` around `label.ui-folio-label`, `input.ui-folio-input` (`aria-invalid` with an
 * error, `data-mono`), `.ui-folio-description` and `p.ui-folio-error`.
 */
export const TextField = <M>(h: Html.H<M>, config: FieldConfig<M> & Readonly<{ type?: string }>) =>
  h.div.class("ui-folio-field").children(
    fieldLabel(h, config),
    h.input
      .class("ui-folio-input")
      .attrs({
        id: config.id,
        type: config.type ?? "text",
        placeholder: config.placeholder,
        "aria-describedby": describedBy(config),
        "aria-invalid": config.error === undefined ? undefined : "true",
        "data-mono": flag(config.isMono === true),
      })
      .disabled(config.isDisabled ?? false)
      .value(config.value)
      .on("input", ({ value }) => config.onInput(value)),
    ...described(h, config),
  );

/** A labelled multi-line field, as `TextField` with `textarea.ui-folio-input`. */
export const TextareaField = <M>(h: Html.H<M>, config: FieldConfig<M>) =>
  h.div.class("ui-folio-field").children(
    fieldLabel(h, config),
    h.textarea
      .class("ui-folio-input")
      .attrs({
        id: config.id,
        placeholder: config.placeholder,
        "aria-describedby": describedBy(config),
        "aria-invalid": config.error === undefined ? undefined : "true",
        "data-mono": flag(config.isMono === true),
      })
      .disabled(config.isDisabled ?? false)
      .value(config.value)
      .on("input", ({ value }) => config.onInput(value)),
    ...described(h, config),
  );

// SETTINGS AND SCREEN

/**
 * The settings side panel, `.ui-folio-settings`: `.ui-folio-settings-head` with
 * `h2.ui-folio-settings-title` and Close (`button.ui-folio-settings-close`), for phones, where
 * the app's CSS can show the panel over the whole screen, then `aside.ui-folio-settings-panel`.
 */
export const SettingsPanel = <M, C extends View.Children<M>>(
  h: Html.H<M>,
  config: Readonly<{ id: string; title: string; onClose: M; children: C }>,
) =>
  h.div
    .class("ui-folio-settings")
    .attr("id", config.id)
    .children(
      h.div
        .class("ui-folio-settings-head")
        .children(
          h.h2.class("ui-folio-settings-title").children(config.title),
          h.button
            .class("ui-folio-settings-close")
            .attr("type", "button")
            .on("click", config.onClose)
            .children("Close"),
        ),
      h.aside
        .class("ui-folio-settings-panel")
        .attr("aria-label", config.title)
        .children(config.children),
    );

/**
 * The writer's screen, `form.ui-folio`: one form around the bar, `fieldset.ui-folio-body` with
 * the document and its settings (`data-settings` when there are any), and the phone bar. It
 * carries `data-writing`, so the app's CSS can hide its own chrome while it shows.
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
    .class("ui-folio")
    .attrs({ id: config.formId, "data-writing": "", "aria-label": config.label })
    .on("submit", config.onSubmit)
    .children(
      config.bar,
      h.fieldset
        .class("ui-folio-body")
        .attr("data-settings", flag(config.settings !== undefined))
        .disabled(config.isBusy)
        .children(config.document, config.settings),
      config.phoneBar,
    );

/**
 * Asks before leaving throws away unsaved work, such as a navigation the page held. Parts:
 * `.ui-folio-discard` (a `display: contents` wrapper), the AlertDialog's
 * `.ui-folio-discard-backdrop`, `-viewport` and `-popup`, `h2.ui-folio-discard-title`,
 * `p.ui-folio-discard-description`, and `.ui-folio-discard-actions` with Keep editing
 * (`button.ui-folio-discard-keep`) and Discard (`button.ui-folio-discard-confirm`).
 */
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
      h.div.class("ui-folio-discard").children(
        dialog.portal(h.div)?.children(
          dialog.backdrop(h.div)?.class("ui-folio-discard-backdrop"),
          dialog
            .viewport(h.div)
            .class("ui-folio-discard-viewport")
            .children(
              dialog
                .popup(h.div)
                .class("ui-folio-discard-popup")
                .children(
                  dialog
                    .title(h.h2)
                    .class("ui-folio-discard-title")
                    .children("Discard unsaved changes?"),
                  dialog
                    .description(h.p)
                    .class("ui-folio-discard-description")
                    .children(`This ${config.noun} has changes that are not saved.`),
                  h.div
                    .class("ui-folio-discard-actions")
                    .children(
                      dialog
                        .initialFocus(dialog.close(h.button))
                        .class("ui-folio-discard-keep")
                        .attr("type", "button")
                        .children("Keep editing"),
                      h.button
                        .class("ui-folio-discard-confirm")
                        .attr("type", "button")
                        .on("click", config.onConfirm)
                        .children("Discard"),
                    ),
                ),
            ),
        ),
      ),
  });
