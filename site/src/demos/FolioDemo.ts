import {
  Bar,
  DocumentColumn,
  FieldSection,
  History,
  LeadField,
  PhoneBar,
  SaveState,
  Screen,
  SettingsPanel,
  TextField,
  TitleField,
  fieldErrorsOf,
  revalidate,
  validate,
} from "@jfalava/ui-effect-ui/folio";
import { Toast } from "@jfalava/ui-effect-ui/toast";
import { Match, Option, Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { ToastProvider } from "effect/ui/kit";

/**
 * Folio editing one list: its own undo history, field validation on save, the Details panel and
 * the phone bar. It fills its window here, as it fills the screen in an app. An app binds Undo
 * and Redo with `historyBindings`; this page has other editors, so only the bar's buttons undo.
 */

const Draft = Schema.Struct({ title: Schema.String, lead: Schema.String, slug: Schema.String });
type Draft = typeof Draft.Type;

const DraftRequest = Schema.Struct({
  title: Schema.NonEmptyString.annotate({ message: "Give the list a title." }),
  lead: Schema.String,
  slug: Schema.String.check(
    Schema.isPattern(/^[a-z0-9-]+$/u, { message: "Lowercase letters, digits and dashes only." }),
  ),
});
const check = validate(DraftRequest);

const saved: Draft = {
  title: "Weekend groceries",
  lead: "Everything for Saturday's lunch.",
  slug: "weekend-groceries",
};

const FolioModel = Schema.Struct({
  draft: Draft,
  baseline: Draft,
  history: History.History(Draft),
  save: SaveState,
  isDetailsOpen: Schema.Boolean,
});
type FolioModel = typeof FolioModel.Type;

const FolioMessage = UiSchema.TaggedEnum({
  ChangedTitle: { value: Schema.String },
  ChangedLead: { value: Schema.String },
  ChangedSlug: { value: Schema.String },
  PressedUndo: {},
  PressedRedo: {},
  ToggledDetails: {},
  Submitted: {},
});

/** One edit of the draft, recorded in the History; typing into a field is a step per word. */
const edit = (model: FolioModel, draft: Draft, typing: History.Typing): FolioModel => {
  const isEdit = History.changed(model.draft, draft);
  return {
    ...model,
    draft,
    history: History.record(model.history, model.draft, isEdit, typing),
    save: isEdit ? revalidate(model.save, () => check(draft)) : model.save,
  };
};

const travel = (model: FolioModel, direction: "back" | "forward"): FolioModel =>
  Option.match(History.travel(model.history, model.draft, direction), {
    onNone: () => model,
    onSome: ({ history, target }) => ({
      ...model,
      draft: target,
      history,
      save: revalidate(model.save, () => check(target)),
    }),
  });

export const FolioDemo = Html.component({
  name: "FolioDemo",
  /** Prefixes its element ids, so the demo can show in several panes at once. */
  props: Schema.Struct({ scope: Schema.String }),
  model: FolioModel,
  message: FolioMessage,
}).make({
  init: () => ({
    draft: saved,
    baseline: saved,
    history: History.empty,
    save: SaveState.Idle(),
    isDetailsOpen: false,
  }),
  update: {
    ChangedTitle: ($, { value }) =>
      edit($.model, { ...$.model.draft, title: value }, { key: "title", value }),
    ChangedLead: ($, { value }) =>
      edit($.model, { ...$.model.draft, lead: value }, { key: "lead", value }),
    ChangedSlug: ($, { value }) =>
      edit($.model, { ...$.model.draft, slug: value }, { key: "slug", value }),
    PressedUndo: ($) => travel($.model, "back"),
    PressedRedo: ($) => travel($.model, "forward"),
    ToggledDetails: ($) => $.evolve({ isDetailsOpen: !$.model.isDetailsOpen }),
    // Nothing is sent anywhere: a valid draft becomes the saved one.
    Submitted: ($) =>
      Match.valueTags(check($.model.draft), {
        Valid: () =>
          $.evolve({ baseline: $.model.draft, save: SaveState.Idle() }).send(
            ToastProvider,
            Toast.RequestedAdd({
              toast: {
                id: "folio-saved",
                type: "success",
                title: "Saved",
                description: $.model.draft.title,
              },
            }),
          ),
        Invalid: ({ fieldErrors }) => $.evolve({ save: SaveState.Invalid({ fieldErrors }) }),
      }),
  },
  view: (h, model) => {
    const { scope } = h.props;
    const errors = fieldErrorsOf(model.save);
    const isDirty = History.isChanged(model.draft, model.baseline);
    const save = {
      formId: `${scope}-folio`,
      label: "Save list",
      isSaving: false,
      isNew: false,
      shortcut: "Mod+S",
    } as const;
    return h.div.class("demo-window").children(
      Screen(h, {
        formId: `${scope}-folio`,
        label: "Edit list",
        onSubmit: FolioMessage.Submitted(),
        isBusy: false,
        bar: Bar(h, {
          back: { href: "#folio", label: "Lists" },
          history: {
            state: model.history,
            onUndo: FolioMessage.PressedUndo(),
            onRedo: FolioMessage.PressedRedo(),
          },
          isDirty,
          isBusy: false,
          settings: {
            isOpen: model.isDetailsOpen,
            onToggle: FolioMessage.ToggledDetails(),
            panelId: `${scope}-folio-details`,
            label: "Details",
          },
          save,
        }),
        document: DocumentColumn(h, [
          TitleField(h, {
            id: `${scope}-folio-title`,
            label: "Title",
            value: model.draft.title,
            placeholder: "Untitled list",
            onInput: (value) => FolioMessage.ChangedTitle({ value }),
            error: errors.title,
          }),
          LeadField(h, {
            id: `${scope}-folio-lead`,
            label: "Summary",
            value: model.draft.lead,
            placeholder: "What the list is for",
            onInput: (value) => FolioMessage.ChangedLead({ value }),
          }),
          FieldSection(h, "Sharing", [
            TextField(h, {
              id: `${scope}-folio-slug`,
              label: "Address",
              description: "The list's public address, after keweke.jfa.dev/l/.",
              value: model.draft.slug,
              onInput: (value) => FolioMessage.ChangedSlug({ value }),
              error: errors.slug,
              isMono: true,
            }),
          ]),
        ]),
        settings: model.isDetailsOpen
          ? SettingsPanel(h, {
              id: `${scope}-folio-details`,
              title: "Details",
              onClose: FolioMessage.ToggledDetails(),
              children: [
                h.p
                  .class("text-sm text-muted-foreground")
                  .children("The panel beside the document, for what the page keeps apart."),
              ],
            })
          : undefined,
        phoneBar: PhoneBar(h, { cancelHref: "#folio", save, isBusy: false }),
      }),
    );
  },
});
