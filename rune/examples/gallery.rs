//! Every component of the theme and the crate in one window, light or dark as the system is.
//! `cargo run --example gallery` opens it; debug builds also render it headless:
//! `-- --snap gallery.png --scene components --size 760x900 [--theme dark]`, a scene per state
//! of the update badge, and `settings`, a companion's page of grouped settings (`--list-scenes`).

use jfalava_ui_rune::{
    Callout, FAMILIES, FONTS, KbdGroup, KbdSize, Mark, SettingsGroup, SettingsRow, Tabs, Tone,
    UpdateBadge, UpdateState, code, command, display, kit, label, meta, page_title,
};
use rune::{AppSpec, Cx, El, TextEdit, col, row, text};
use rune_kit::{
    Badge, BadgeVariant, Button, ButtonVariant, ControlSize, IconButton, ProgressCircle,
    SegmentedControl, Spinner, Switch, TextInput, glyphs,
};

struct Gallery {
    settings: bool,
    page: usize,
    badge: Option<UpdateState>,
    help: bool,
    on: bool,
    tab: usize,
    query: TextEdit,
}

fn init() -> Gallery {
    Gallery {
        settings: false,
        page: 4,
        badge: None,
        help: true,
        on: true,
        tab: 0,
        query: TextEdit::new("how was the concert"),
    }
}

fn section(k: &rune_kit::Kit, title: &str, content: El) -> El {
    col()
        .w_full()
        .gap(8.0)
        .child(label(k, title))
        .child(content)
}

/// A companion's page: its name in the display title over grouped settings.
fn settings(s: &Gallery, k: &rune_kit::Kit) -> El {
    let dot = |c| rune::el().size(8.0, 8.0).radius(4.0).fill(c);
    let theme = SegmentedControl::new(&["System", "Light", "Dark"], Some(s.tab))
        .label("Theme")
        .fit()
        .on_pick(|s: &mut Gallery, i, _| s.tab = i)
        .build(k);
    let switch = |on: bool, label: &str| Switch::new(on).label(label).hide_label().build(k);
    col()
        .key("page")
        .w_full()
        .h_full()
        .padding(24.0)
        .gap(24.0)
        .fill(k.c.page)
        .child(
            col()
                .gap(4.0)
                .child(display(k, "Hermes"))
                .child(meta(k, "A companion on jfa-mac-mini, awake since 09:12.")),
        )
        .child(
            Tabs::new("companion")
                .label("Companion")
                .tabs(["Overview", "Memories", "Dreams", "Log", "Settings"])
                .selected(s.page)
                .on_select(|s: &mut Gallery, i, _| s.page = i)
                .build(k),
        )
        .child(
            SettingsGroup::titled("Appearance").row(
                SettingsRow::new("Theme")
                    .description("Follow macOS, or keep Clanka light or dark.")
                    .control(theme)
                    .key("theme"),
            )
            .build(k),
        )
        .child(
            SettingsGroup::titled("Gateway")
                .row(
                    SettingsRow::new("Hermes' gateway")
                        .description("Running on port 8642. Updates restart it, which drops the companions' open conversations for a moment.")
                        .leading(dot(k.c.success.fg))
                        .control(Button::new("Restart").control_size(ControlSize::Small).build(k))
                        .key("gateway"),
                )
                .row(
                    SettingsRow::new("Doctor")
                        .description("Frozen: nothing writes until you unfreeze.")
                        .leading(dot(k.c.warning.fg))
                        .control(switch(s.on, "Doctor"))
                        .key("doctor"),
                )
                .row(SettingsRow::new("Launch at login").control(switch(false, "Launch at login")).key("login"))
                .build(k),
        )
        .child(
            SettingsGroup::titled("Keyboard")
                .row(
                    SettingsRow::new("Open Settings")
                        .control(KbdGroup::new(["⌘", ","]).build(k)),
                )
                .row(
                    SettingsRow::new("Sleep on it now")
                        .description("Starts tonight's dream early.")
                        .control(KbdGroup::new(["⌃", "⌘", "S"]).build(k)),
                )
                .row(
                    SettingsRow::new("Zoom in, out and back")
                        .control(
                            row()
                                .gap(8.0)
                                .child(KbdGroup::new(["⌘", "+"]).build(k))
                                .child(KbdGroup::new(["⌘", "−"]).build(k))
                                .child(KbdGroup::new(["⌘", "0"]).build(k)),
                        ),
                )
                .row(
                    SettingsRow::new("In a sidebar, small")
                        .control(KbdGroup::new(["⌘", ","]).size(KbdSize::Small).build(k)),
                )
                .build(k),
        )
        .child(
            SettingsGroup::new()
                .row(SettingsRow::new("Version 0.7.0").description("Checked for updates a minute ago."))
                .build(k),
        )
}

fn view(s: &Gallery, cx: &mut Cx<Gallery>) -> El {
    let k = kit(cx.system_dark());
    if s.settings {
        return rune_kit::root(settings(s, k), []);
    }
    let buttons = row()
        .gap(8.0)
        .flex_wrap()
        .center_y()
        .child(
            Button::new("Update")
                .variant(ButtonVariant::Contrast)
                .build(k),
        )
        .child(Button::new("Neutral").build(k))
        .child(
            Button::new("Outline")
                .variant(ButtonVariant::Outline)
                .build(k),
        )
        .child(Button::new("Ghost").variant(ButtonVariant::Ghost).build(k))
        .child(
            Button::new("Delete")
                .variant(ButtonVariant::Danger)
                .build(k),
        )
        .child(
            Button::new("Small")
                .variant(ButtonVariant::Contrast)
                .control_size(ControlSize::Small)
                .build(k),
        )
        .child(IconButton::new(&glyphs::PLUS).label("Add").build(k));
    let controls = row()
        .gap(16.0)
        .flex_wrap()
        .center_y()
        .child(
            Switch::new(s.on)
                .label("Doctor")
                .on_toggle(|s: &mut Gallery| s.on = !s.on)
                .build(k),
        )
        .child(Switch::new(false).label("Off").standard().build(k))
        .child(
            SegmentedControl::new(&["Overview", "Memories", "Recall"], Some(s.tab))
                .label("Views")
                .as_tabs()
                .fit()
                .on_pick(|s: &mut Gallery, i, _| s.tab = i)
                .build(k),
        )
        .child(Spinner::new().build(k))
        .child(ProgressCircle::new(0.4).build(k));
    let badges = row()
        .gap(6.0)
        .center_y()
        .child(Badge::new("neutral").build(k))
        .child(Badge::new("accent").variant(BadgeVariant::Accent).build(k))
        .child(Badge::new("subtle").variant(BadgeVariant::Subtle).build(k));
    let input = TextInput::new(&s.query)
        .label("What you would say")
        .text_style(jfalava_ui_rune::input(k))
        .width(None)
        .on_edit(|s: &mut Gallery| &mut s.query)
        .build(k);
    let marks = row().gap(6.0).flex_wrap().children(
        [
            ("neutral", Tone::Neutral),
            ("subtle", Tone::Subtle),
            ("vivid", Tone::Accent),
            ("kept", Tone::Success),
            ("stale", Tone::Warning),
            ("hot", Tone::Danger),
        ]
        .map(|(l, t)| Mark::new(l).tone(t).build(k)),
    );
    let callouts = col()
        .w_full()
        .gap(8.0)
        .child(
            Callout::new(Tone::Neutral)
                .text(k, "Archived by a fork: nothing writes to this memory.")
                .build(k),
        )
        .child(
            Callout::new(Tone::Subtle)
                .text(k, "Choose a companion in the sidebar.")
                .build(k),
        )
        .child(
            Callout::new(Tone::Accent)
                .text(k, "A new night waits to be slept on.")
                .build(k),
        )
        .child(
            Callout::new(Tone::Success)
                .text(k, "Re-read 2 memories.")
                .build(k),
        )
        .child(
            Callout::new(Tone::Warning)
                .text(
                    k,
                    "Frozen by the doctor: nothing writes until you unfreeze.",
                )
                .build(k),
        )
        .child(
            Callout::new(Tone::Danger)
                .text(k, "This machine could not be reached.")
                .child(code(
                    k,
                    "jfa@nas.local: Permission denied (publickey,password).",
                ))
                .build(k),
        );
    let page = col()
        .key("page")
        .w_full()
        .h_full()
        .padding(24.0)
        .gap(20.0)
        .fill(k.c.page)
        .child(
            col()
                .gap(4.0)
                .child(page_title(k, "jfa.dev for Rune"))
                .child(meta(k, "IBM Plex Sans, Google Sans Code and Zilla Slab, from @jfalava/ui-brand's tokens.")),
        )
        .child(section(
            k,
            "Type",
            col()
                .gap(4.0)
                .child(text("Body copy in the kit's ui style, 13 on 20.").font(k.ty.ui).color(k.c.text_base))
                .child(text("A title in ui_medium").font(k.ty.body_medium).color(k.c.text_base))
                .child(text("let mono = \"Google Sans Code\";").font(k.ty.mono).color(k.c.text_base)),
        ))
        .child(section(k, "Buttons", buttons))
        .child(section(k, "Controls", controls))
        .child(section(k, "Input, in the serif", input))
        .child(section(k, "Badges and marks", col().gap(8.0).child(badges).child(marks)))
        .child(section(k, "Callouts", callouts))
        .child(section(
            k,
            "Code",
            col()
                .gap(8.0)
                .child(code(k, "clanka upgrade\nError: replacing /Users/jfa/.local/bin/clanka"))
                .child(command::<Gallery>(k, "curl -fsSL https://clanka.jfa.dev/install.sh | sh")),
        ));
    let layer: Vec<El> = s
        .badge
        .clone()
        .map(|state| {
            UpdateBadge::new("update", state)
                .app("clanka")
                .help(s.help.then_some("This will restart Hermes' gateway"))
                .reduced_motion(true)
                .on_update(|s: &mut Gallery, _| s.badge = Some(UpdateState::Progress(None)))
                .on_relaunch(|_, _| {})
                .on_details(|_, _| {})
                .on_close(|s: &mut Gallery, _| s.badge = None)
                .build(k)
        })
        .into_iter()
        .collect();
    rune_kit::root(page, layer)
}

fn badge(s: &mut Gallery, state: UpdateState) {
    s.badge = Some(state);
}

fn main() {
    rune::run(AppSpec::<Gallery> {
        scenes: &[
            ("components", |_| {}),
            ("settings", |s| s.settings = true),
            ("badge-available", |s| {
                badge(
                    s,
                    UpdateState::Available {
                        version: "0.7.0".into(),
                    },
                )
            }),
            ("badge-available-no-help", |s| {
                badge(
                    s,
                    UpdateState::Available {
                        version: "0.7.0".into(),
                    },
                );
                s.help = false;
            }),
            ("badge-downloading", |s| {
                badge(s, UpdateState::Progress(None))
            }),
            ("badge-progress", |s| {
                badge(s, UpdateState::Progress(Some(0.13)))
            }),
            ("badge-installing", |s| badge(s, UpdateState::Installing)),
            ("badge-done", |s| {
                badge(
                    s,
                    UpdateState::Done {
                        version: "0.7.0".into(),
                    },
                )
            }),
            ("badge-failed", |s| badge(s, UpdateState::Failed)),
        ],
        fonts: FONTS,
        families: FAMILIES,
        ..AppSpec::new("jfa.dev for Rune", (760.0, 900.0), init, view)
    });
}
