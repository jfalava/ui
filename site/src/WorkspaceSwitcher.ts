import Add01Icon from "@hugeicons/core-free-icons/Add01Icon";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import ArrowRight02Icon from "@hugeicons/core-free-icons/ArrowRight02Icon";
import Delete02Icon from "@hugeicons/core-free-icons/Delete02Icon";
import FolderMoveToIcon from "@hugeicons/core-free-icons/FolderMoveToIcon";
import Layers01Icon from "@hugeicons/core-free-icons/Layers01Icon";
import PencilEdit01Icon from "@hugeicons/core-free-icons/PencilEdit01Icon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import { Icon } from "@jfalava/ui-effect-ui/icon";
import * as Workspace from "@jfalava/ui-effect-ui/workspace";
import { Schema } from "effect";
import { Component, UiSchema } from "effect/ui";
import { Html, HtmlCommand } from "effect/ui/html";
import { ListNavigation, Popover } from "effect/ui/kit";

import { labelOf } from "./sections.ts";
import { inRecentOrder, moveTabs, paneOf, tabsToMove, Transfer, Workspaces } from "./workspace.ts";

const Name = Html.ref("WorkspaceName", "input");
const Pick = Html.ref("PickWorkspace", "button");
const Cancel = Html.ref("CancelDelete", "button");
const Editor = Schema.Struct({
  original: Schema.NullOr(Schema.String),
  draft: Schema.String,
  copy: Schema.Boolean,
  deleting: Schema.Boolean,
});
const Message = UiSchema.TaggedEnum({
  Open: {},
  Close: {},
  HoverTrigger: {},
  DropOnTrigger: { group: Schema.String },
  Highlight: { index: Schema.NullOr(Schema.Int) },
  Move: { from: Schema.Int, key: Schema.String },
  Pick: { name: Schema.String },
  Edit: { name: Schema.NullOr(Schema.String) },
  TypeName: { draft: Schema.String },
  ToggleCopy: {},
  Cancel: {},
  Save: {},
  AskDelete: {},
  Delete: {},
});
const Events = UiSchema.TaggedEnum({
  Changed: { workspaces: Workspaces, switching: Schema.Boolean },
  Hovered: {},
  Dropped: { group: Schema.String },
  CanceledMove: {},
});
const closed = { open: false, editor: null, highlight: null };

const nameTaken = (spaces: Workspaces, { draft, original }: typeof Editor.Type) =>
  inRecentOrder(spaces).some(
    ({ name }) => name !== original && name.toLowerCase() === draft.trim().toLowerCase(),
  );

export const WorkspaceSwitcher = Html.component({
  name: "WorkspaceSwitcher",
  props: Schema.Struct({
    spaces: Workspaces,
    saving: Schema.Boolean,
    moving: Schema.NullOr(Transfer),
    dragType: Schema.NullOr(Schema.String),
  }),
  model: Schema.Struct({
    open: Schema.Boolean,
    editor: Schema.NullOr(Editor),
    highlight: Schema.NullOr(Schema.Int),
  }),
  message: Message,
  events: Events,
}).make({
  init: () => closed,
  update: {
    Open: ($) => $.evolve({ open: true }),
    Close: ($) => ($.props.moving ? $.set(closed).emit(Events.CanceledMove()) : $.set(closed)),
    HoverTrigger: ($) => $.emit(Events.Hovered()),
    DropOnTrigger: ($, { group }) =>
      $.emit(Events.Dropped({ group })).run(HtmlCommand.focus(Pick.at("0"), () => Component.noop)),
    Highlight: ($, { index }) => $.evolve({ highlight: index }),
    Move: ($, { from, key }) => {
      const last = $.props.spaces.others.length - ($.props.moving ? 1 : 0);
      const to = ListNavigation.target(key, { at: from, last });
      return to === undefined
        ? $.model
        : $.run(HtmlCommand.focus(Pick.at(String(to)), () => Component.noop));
    },
    Pick: ($, { name }) => {
      const { spaces, moving } = $.props;
      const next = spaces.others.find((entry) => entry.name === name);
      if (!next) {
        return $.set(closed);
      }
      const workspaces = moving
        ? moveTabs(spaces, moving, name)
        : { ...next, others: inRecentOrder(spaces).filter((entry) => entry !== next) };
      return workspaces === spaces
        ? $.model
        : $.set(closed).emit(Events.Changed({ workspaces, switching: true }));
    },
    Edit: ($, { name }) => {
      const edit = $.evolve({
        editor: { original: name, draft: name ?? "", copy: false, deleting: false },
      }).run(
        HtmlCommand.focus(Name, () => Component.noop),
        HtmlCommand.select(Name, () => Component.noop),
      );
      return $.props.dragType && $.props.moving
        ? edit.emit(Events.Dropped({ group: $.props.moving.group }))
        : edit;
    },
    TypeName: ($, { draft }) =>
      $.model.editor ? $.evolve({ editor: { ...$.model.editor, draft } }) : $.model,
    ToggleCopy: ($) =>
      $.model.editor
        ? $.evolve({ editor: { ...$.model.editor, copy: !$.model.editor.copy } })
        : $.model,
    Cancel: ($) =>
      $.evolve({ editor: null }).run(HtmlCommand.focus(Pick.at("0"), () => Component.noop)),
    Save: ($) => {
      const { editor } = $.model;
      const { spaces } = $.props;
      const name = Workspace.cleanName(editor?.draft);
      if (!editor || !name || nameTaken(spaces, editor)) {
        return $.model;
      }
      if ($.props.moving) {
        return $.set(closed).emit(
          Events.Changed({ workspaces: moveTabs(spaces, $.props.moving, name), switching: true }),
        );
      }
      if (editor.original === null) {
        const set = editor.copy ? spaces.set : Workspace.initial(paneOf(null));
        return $.set(closed).emit(
          Events.Changed({
            workspaces: { name, set, recent: [], others: inRecentOrder(spaces) },
            switching: true,
          }),
        );
      }
      const [active, ...others] = inRecentOrder(spaces).map((entry) =>
        entry.name === editor.original ? { ...entry, name } : entry,
      );
      return active
        ? $.set(closed).emit(
            Events.Changed({ workspaces: { ...active, others }, switching: false }),
          )
        : $.model;
    },
    AskDelete: ($) =>
      $.model.editor
        ? $.evolve({ editor: { ...$.model.editor, deleting: true } }).run(
            HtmlCommand.focus(Cancel, () => Component.noop),
          )
        : $.model,
    Delete: ($) => {
      const { spaces } = $.props;
      const [active, ...others] = inRecentOrder(spaces).filter(
        (entry) => entry.name !== $.model.editor?.original,
      );
      return active
        ? $.set(closed).emit(
            Events.Changed({
              workspaces: { ...active, others },
              switching: active.name !== spaces.name,
            }),
          )
        : $.model;
    },
  },
  view: (h, model) => {
    const { spaces, saving, moving, dragType } = h.props;
    const { editor } = model;
    const open = model.open || moving !== null;
    const entries = moving ? spaces.others : inRecentOrder(spaces);
    const tabs = moving ? tabsToMove(spaces.set, moving) : [];
    const panes = tabs.flatMap(Workspace.panesOf);
    const subject = moving?.whole
      ? `${tabs[0]?.collection?.name} (${tabs.length} ${tabs.length === 1 ? "tab" : "tabs"})`
      : (tabs[0]?.name ?? panes.map((pane) => labelOf(pane.section)).join(" · "));
    const title = `Switch workspace: ${spaces.name}`;
    const trigger = h.button
      .class("workspace-trigger")
      .attrs({ type: "button", title, "aria-label": title });
    const destination = (index: number, name: string | null, unavailable = false) => {
      const action = name === null ? Message.Edit({ name }) : Message.Pick({ name });
      const button = h.button.ref(Pick.at(String(index))).on("click", action);
      return dragType && moving && !unavailable
        ? button
            .dropTarget({ accepts: [dragType], dropEffect: "move" })
            .on("dragenter", Message.Highlight({ index }))
            .on("dragleave", Message.Highlight({ index: null }))
            .on("drop", ({ data }) => (data[dragType] === moving.group ? action : undefined))
        : button;
    };
    const creating = editor?.original === null;
    const taken = editor && nameTaken(spaces, editor);
    const cancel = h.button
      .ref(Cancel)
      .class("ui-button")
      .attr("type", "button")
      .on("click", Message.Cancel())
      .children("Cancel");
    const heading = moving
      ? `Move ${subject} to${editor ? " a new workspace" : "…"}`
      : !editor
        ? "Workspaces"
        : editor.deleting
          ? "Delete workspace?"
          : creating
            ? "New workspace"
            : "Rename workspace";
    const body = !open
      ? null
      : !editor
        ? [
            h.div.class("ui-tab-list-items mt-1").children(
              h.ul.children(
                entries.map(({ name, set }, i) => {
                  const count = set.groups.length;
                  const current = name === spaces.name;
                  const highlighted = dragType && model.highlight === i;
                  const free = Workspace.defaults.maxPanes - Workspace.paneCount(set);
                  const unavailable = panes.length > free;
                  const detail = unavailable
                    ? `Needs ${panes.length} ${panes.length === 1 ? "pane" : "panes"} · ${free} available`
                    : `${count} ${count === 1 ? "tab" : "tabs"} · ${labelOf(Workspace.activePane(set).section)}`;
                  return h.li
                    .key(name)
                    .class("ui-tab-list-item")
                    .attr("data-active", current || highlighted ? "" : undefined)
                    .children(
                      destination(i, name, unavailable)
                        .class("ui-tab-list-pick")
                        .attrs({
                          type: "button",
                          title: name,
                          "aria-label": name,
                          "aria-description": detail,
                          "aria-current": current ? "true" : undefined,
                          "aria-disabled": unavailable ? "true" : undefined,
                        })
                        .on(
                          "keydown",
                          (event) =>
                            ListNavigation.isKey(event)
                              ? Message.Move({ from: i, key: event.key })
                              : undefined,
                          { preventDefault: true },
                        )
                        .children(
                          Icon(h, Layers01Icon, "ui-icon-sm"),
                          h.span
                            .class("ui-tab-list-label")
                            .children(h.span.children(name), h.small.children(detail)),
                          current && Icon(h, Tick02Icon, "ui-icon-sm"),
                          highlighted && Icon(h, ArrowRight02Icon, "ui-icon-sm"),
                        ),
                      !moving &&
                        h.button
                          .class("ui-tab-list-close")
                          .attrs({
                            type: "button",
                            title: `Edit ${name}`,
                            "aria-label": `Edit ${name}`,
                          })
                          .on("click", Message.Edit({ name }))
                          .children(Icon(h, PencilEdit01Icon, "ui-icon-xs")),
                    );
                }),
              ),
            ),
            entries.length > 0 && h.div.class("ui-menu-separator shrink-0"),
            destination(entries.length, null)
              .class("workspace-new")
              .attr("data-active", dragType && model.highlight === entries.length ? "" : undefined)
              .attr("type", "button")
              .children(Icon(h, Add01Icon, "ui-icon-sm"), "New workspace"),
            !saving &&
              h.p
                .class("px-2 pb-1 text-xs text-muted-foreground")
                .children("Workspaces last for this visit only."),
          ]
        : editor.deleting
          ? h.div
              .class("workspace-confirm space-y-4 p-2")
              .children(
                h.p
                  .class("wrap-anywhere")
                  .children(
                    `“${editor.original}” and its tab history will be deleted. This can’t be undone.`,
                  ),
                h.div
                  .class("flex justify-end gap-2")
                  .children(
                    cancel,
                    h.button
                      .class("ui-button")
                      .attrs({ type: "button", "data-variant": "destructive" })
                      .on("click", Message.Delete())
                      .children("Delete"),
                  ),
              )
          : h.form
              .class("space-y-3 p-2")
              .on("submit", Message.Save(), { preventDefault: true })
              .children(
                h.label.class("ui-field").children(
                  "Workspace name",
                  h.input
                    .ref(Name)
                    .attrs({
                      type: "text",
                      autocomplete: "off",
                      maxlength: String(Workspace.defaults.maxName),
                      "aria-invalid": taken ? "true" : undefined,
                    })
                    .value(editor.draft)
                    .on("input", ({ value }) => Message.TypeName({ draft: value })),
                ),
                taken &&
                  h.p
                    .class("text-sm text-destructive")
                    .attr("role", "alert")
                    .children("That name is already in use."),
                creating &&
                  !moving &&
                  h.label
                    .class("flex cursor-pointer items-center justify-between gap-2")
                    .children(
                      "Copy current tabs and splits",
                      h.input
                        .class("restore-switch")
                        .attrs({ type: "checkbox", role: "switch" })
                        .checked(editor.copy)
                        .on("change", Message.ToggleCopy()),
                    ),
                h.div.class("flex justify-end gap-2").children(
                  !creating &&
                    spaces.others.length > 0 &&
                    h.button
                      .class("ui-icon-button mr-auto")
                      .attrs({
                        type: "button",
                        title: "Delete workspace",
                        "aria-label": "Delete workspace",
                      })
                      .on("click", Message.AskDelete())
                      .children(Icon(h, Delete02Icon, "ui-icon-sm")),
                  cancel,
                  h.button
                    .class("ui-button")
                    .attrs({ type: "submit", "data-variant": "primary" })
                    .disabled(
                      !editor.draft.trim() ||
                        Boolean(taken) ||
                        editor.draft.trim() === editor.original,
                    )
                    .children(moving ? "Create and move" : creating ? "Create" : "Save"),
                ),
              );
    return Popover(h, {
      key: "workspaces",
      props: {
        open,
        side: "bottom",
        align: "start",
        sideOffset: 6,
        collisionPadding: 8,
        initialFocus: !dragType,
        finalFocus: !dragType,
      },
      onEmit: {
        RequestedOpen: () => Message.Open(),
        RequestedClose: () => Message.Close(),
        Settled: () => undefined,
      },
      view: (popover) =>
        h.span.class("ui-contents").children(
          popover
            .trigger({
              element: dragType
                ? trigger
                    .attr("data-dragging", "")
                    .dropTarget({ accepts: [dragType], dropEffect: "move" })
                    .on("dragenter", Message.HoverTrigger())
                    .on("drop", ({ data }) =>
                      data[dragType] ? Message.DropOnTrigger({ group: data[dragType] }) : undefined,
                    )
                : trigger,
            })
            .children(
              h.span.class("truncate").children(spaces.name),
              Icon(h, dragType ? FolderMoveToIcon : ArrowDown01Icon, "ui-icon-xs"),
            ),
          popover.portal(h.div)?.children(
            popover
              .positioner(h.div)
              .class("ui-tab-list-positioner")
              .children(
                popover
                  .popup(h.div)
                  .class("ui-tab-list workspace-list")
                  .attr("data-dragging", dragType ? "" : undefined)
                  .children(
                    popover
                      .title(h.h2)
                      .class("ui-tab-list-recent truncate shrink-0")
                      .attr("title", heading)
                      .children(heading),
                    body,
                  ),
              ),
          ),
        ),
    });
  },
});
