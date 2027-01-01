# jfa_ui

Components for native apps on [Blood](https://github.com/anomalyco/blood)'s `ui`. Every component
takes a `Theme`, a plain value with the colors, font slots and radii, so an app changes its look by
passing another one. `Theme.dark()` and `Theme.light()` keep their neutral grays with or without
relief and grain.

| File             | What it has                                                                      |
| ---------------- | -------------------------------------------------------------------------------- |
| `theme.blood`    | `Theme`, `Faces`, `Tone`                                                         |
| `text.blood`     | `text`, `line`, `code`, `command`, `dot`, `rule`, and the `Text` roles           |
| `button.blood`   | `button`, `icon_button`                                                          |
| `bevel.blood`    | `raised`, `sunken`: relief lit from above, in a theme with `bevel`               |
| `callout.blood`  | `callout`, `notice`, `mark`                                                      |
| `settings.blood` | `settings_group`, `settings_row`, `panel`                                        |
| `table.blood`    | `table`: thousands of rows, sortable columns, a selection, controls in cells     |
| `split.blood`    | `split_view`: a sidebar to drag or hide                                          |
| `toggle.blood`   | `checkbox`, `tick`, `switch`                                                     |
| `dialog.blood`   | `dialog`, `dialog_buttons`, `confirm_dialog`, which can ask for a name typed     |
| `input.blood`    | `text_input`                                                                     |
| `area.blood`     | `text_area` and the `TextArea` it edits                                          |
| `tabs.blood`     | `tabs`, `segments`                                                               |
| `popup.blood`    | `select`, `menu`, a `Swatch` for either, and the `popup_layer` for what they open |
| `tip.blood`      | `tip`: words while the pointer is on something, drawn by `tip_layer`             |
| `status.blood`   | `spinner`, `progress`, `kbd`, `placeholder`                                      |
| `flow.blood`     | `wrap` for items over several lines, `prose` for text with inline code           |
| `nav.blood`      | `nav_row`, `section_header`, `disclosure`, `link`                                |
| `update.blood`   | `update_badge`                                                                   |

## Use it

Take it from git at a commit, with Blood 0.0.30. All three lines and their permissions are needed:

```text
Dep { name: "ui", source: .Blood, allow_ffi: true, allow_callbacks: ["blood_ui_live_relayout_cb"] },
Dep { name: "ui.app", source: .Blood, allow_ffi: true },
Dep { name: "jfa_ui", source: .Git { url: "https://github.com/jfalava/ui", rev: "<sha>", path: "blood" }, allow_ffi: true },
```

The app owns all state. `table`, `split_view`, `select` and `menu` send the state to store next;
`text_area` sends events for `TextArea.apply`. In a `v.stack` that fills the window, draw the page,
then `update_badge`, a dialog, `popup_layer` and `tip_layer`, in that order.

`Theme.bevel` gives controls and panels relief. For fine grain behind the sidebar and page,
keep one `jfa_ui.Grain.new()` per window, pass it as `Theme.grain`, and call
`s.grain.sync(mut r, ui.app.MAIN)` after each `Runner.next`. The window holds one tile for both
themes. Hiding the sidebar removes the frame but keeps the page inset.

One `Popup` can serve every `select` and `menu` of a window, since one is open at a time. `popup_layer`
draws it over everything, so nothing clips it. Call `sync` on it after every `ui.app.Runner.next`: it
finds the control after a screen reader's press, and follows it when the page moves.

```text
jfa_ui.menu(mut v, "add", "Add", "plus", items, s.popup, 320.0, false, style, t, |move e| .Popup { e: move e })
jfa_ui.tip(mut v, "Add a companion", s.tip, |move tip| .Tip { tip: move tip })
...
jfa_ui.popup_layer(mut v, "popup", s.popup, t, |move e| .Popup { e: move e })
jfa_ui.tip_layer(mut v, "tip", s.tip, t)
```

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
- A screen reader hears a checkbox as a switch, and tabs, segments, links and tables as buttons and groups.
  It cannot press a single table row; the arrow keys move the selection.
- `ui` gives a disabled element no pointer, so its tip goes on a row around it.
- The focus ring takes its color from the window's theme, not from `Theme`.
- A component cannot set the resize cursor over the split view's divider.

## Develop

From this folder, with the compiler `workspace.blood` names:

- `blood check --all-errors`, `blood lint` and `blood test`.
- `blood build jfa_ui.gallery.main --dev -o target/gallery` builds the gallery, which shows every
  component. `GALLERY_PAGE` (`Basics`, `Table`, `Controls`, `Inputs`, `Flow`, `Select`, `Menu`,
  `Dialog`, `Confirm`, `Update`, `Sidebar`, `Swatch`) and `GALLERY_THEME=light` choose what it opens on.
  `GALLERY_BEVEL=1` turns on relief and grain, and
  `--headless-render out.png --frames 3` draws that to a PNG without a window.
