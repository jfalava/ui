# jfa_ui

Components for native apps on [Blood](https://github.com/anomalyco/blood)'s `ui`, the counterpart of
`rune/`. Every component takes a `Theme`, a plain value with the colors, font slots and radii, so an
app changes its look by passing another one. `Theme.dark()` and `Theme.light()` are neutral grays;
the jfa.dev brand is not here yet.

| File             | What it has                                                                      |
| ---------------- | -------------------------------------------------------------------------------- |
| `theme.blood`    | `Theme`, `Faces`, `Tone`                                                         |
| `text.blood`     | `text`, `line`, `code`, `command`, `dot`, `rule`, and the `Text` roles           |
| `button.blood`   | `button`, `icon_button`                                                          |
| `callout.blood`  | `callout`, `notice`, `mark`                                                      |
| `settings.blood` | `settings_group`, `settings_row`                                                 |
| `table.blood`    | `table`: thousands of rows, sortable columns, a selection, controls in cells     |
| `split.blood`    | `split_view`: a sidebar to drag or hide                                          |
| `toggle.blood`   | `checkbox`, `tick`, `switch`                                                     |
| `dialog.blood`   | `dialog`, `dialog_buttons`, `confirm_dialog`, which can ask for a name typed     |
| `input.blood`    | `text_input`                                                                     |
| `area.blood`     | `text_area` and the `TextArea` it edits                                          |
| `tabs.blood`     | `tabs`, `segments`                                                               |
| `popup.blood`    | `select`, `menu`                                                                 |
| `status.blood`   | `spinner`, `progress`, `kbd`, `placeholder`                                      |
| `flow.blood`     | `wrap` for items over several lines, `prose` for text with inline code           |
| `nav.blood`      | `nav_row`, `section_header`, `disclosure`, `link`                                |
| `update.blood`   | `update_badge`                                                                   |

## Use it

Take it from git at a commit, with Blood 0.0.26. All three lines and their permissions are needed:

```text
Dep { name: "ui", source: .Blood, allow_ffi: true, allow_callbacks: ["blood_ui_live_relayout_cb"] },
Dep { name: "ui.app", source: .Blood, allow_ffi: true },
Dep { name: "jfa_ui", source: .Git { url: "https://github.com/jfalava/ui", rev: "<sha>", path: "blood" }, allow_ffi: true },
```

The app owns all state. `table`, `split_view`, `select` and `menu` send the state to store next;
`text_area` sends events for `TextArea.apply`. Draw `update_badge`, then a dialog, last in a
`v.stack` that fills the window.

To open a dialog ready to type in, call `ui.Cmds.focus` in the same turn, with `dialog_field(dialog, key)`
for a `text_input` its body draws, or `confirm_field(dialog)` for the words a `confirm_dialog` asks for.
`dialog` is the dialog's own id, such as `ui.key("root").child("rename")`.

A text area also needs the window, for the clipboard and the system's input methods. Run the app
with `ui.app.Runner` and call `sync` on each `TextArea` after every `next`:

```text
while r.next(mut s, shell, draw, on) { let _ = s.brief.sync(mut r, ui.app.MAIN) }
```

Before dropping one, as when its dialog closes, call `leave` and then `sync`.

## What `ui` does not allow

- A component cannot find out its own width, so `wrap`, `prose` and `text_area` are given it.
- A screen reader hears a checkbox as a switch, and tabs, links and tables as buttons and groups.
  It cannot press a single table row; the arrow keys move the selection.
- The focus ring takes its color from the window's theme, not from `Theme`.
- A component cannot set the resize cursor over the split view's divider.

## Develop

From this folder, with the compiler `workspace.blood` names:

- `blood check --all-errors`, `blood lint` and `blood test`.
- `blood build jfa_ui.gallery.main --dev -o target/gallery` builds the gallery, which shows every
  component. `GALLERY_PAGE` (`Basics`, `Table`, `Controls`, `Inputs`, `Flow`, `Select`, `Menu`,
  `Dialog`, `Confirm`, `Update`) and `GALLERY_THEME=light` choose what it opens on, and
  `--headless-render out.png --frames 3` draws that to a PNG without a window.
