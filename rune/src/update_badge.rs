//! The update badge: a compact pill pinned to the window's bottom right that offers a newer
//! release, shows the update at work, and says how it went.

use rune::{Edge, El, Icon, Transition, Tx, icon, row, text};
use rune_kit::{
    Button, ButtonVariant, ControlSize, IconButton, IconButtonVariant, Kit, ProgressCircle,
    Spinner, glyphs,
};

/// Where an update stands.
#[derive(Clone, Debug, PartialEq)]
pub enum UpdateState {
    /// A newer release, offered with Update.
    Available { version: String },
    /// Downloading: done as a fraction from 0 to 1 when the size is known, else a spinner. A
    /// fraction that is not a number, as 0 bytes of 0 is, is a size not known.
    Progress(Option<f32>),
    /// Unpacking and replacing, which has no percentage.
    Installing,
    /// Updated, offered with Relaunch.
    Done { version: String },
    /// It failed: Details says why, Try again starts it over.
    Failed,
}

/// An arrow down to a line, for a release to download.
static DOWNLOAD: Icon = Icon {
    name: "jfa-download",
    view: 16.0,
    body: r#"<path d="M8 2.5V10M4.5 6.5L8 10L11.5 6.5M3 13.5H13" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" fill="none"/>"#,
};

type Handler<S> = Box<dyn Fn(&mut S, &mut Tx)>;

/// `UpdateBadge::new("update", state).app("clanka").on_update(..).on_close(..).build(k)`, then
/// put what it returns in `rune_kit::root`'s overlays. It pins itself to the window's bottom
/// right, [`inset`](UpdateBadge::inset) points in, and cuts its title short in a window too
/// narrow for it. The key is the pill's; what `build` returns is the strip that holds it.
pub struct UpdateBadge<S> {
    key: String,
    state: UpdateState,
    app: Option<String>,
    title: Option<String>,
    help: Option<String>,
    inset: f32,
    reduced_motion: bool,
    on_update: Option<Handler<S>>,
    on_relaunch: Option<Handler<S>>,
    on_details: Option<Handler<S>>,
    on_close: Option<Handler<S>>,
}

impl<S: 'static> UpdateBadge<S> {
    pub fn new(key: impl Into<String>, state: UpdateState) -> Self {
        UpdateBadge {
            key: key.into(),
            state,
            app: None,
            title: None,
            help: None,
            inset: 16.0,
            reduced_motion: false,
            on_update: None,
            on_relaunch: None,
            on_details: None,
            on_close: None,
        }
    }

    /// The app's name, which "clanka 0.7.0 is available" starts with.
    pub fn app(mut self, name: impl Into<String>) -> Self {
        self.app = Some(name.into());
        self
    }

    /// Words in place of the state's own.
    pub fn title(mut self, t: impl Into<String>) -> Self {
        self.title = Some(t.into());
        self
    }

    /// A tooltip on the pill, also its accessible description; `None` for none. A bare `None`
    /// names no type to turn into a `String`, so write `None::<&str>` or `flag.then_some("…")`.
    pub fn help(mut self, t: Option<impl Into<String>>) -> Self {
        self.help = t.map(Into::into);
        self
    }

    /// How far in from the window's right and bottom edges, 16 points unless set: more
    /// when the window's content sits inset in a frame, so the pill stays inside it.
    pub fn inset(mut self, points: f32) -> Self {
        self.inset = points;
        self
    }

    /// Shows the pill without its entrance.
    pub fn reduced_motion(mut self, on: bool) -> Self {
        self.reduced_motion = on;
        self
    }

    /// Update when one is available, and Try again after a failure.
    pub fn on_update(mut self, f: impl Fn(&mut S, &mut Tx) + 'static) -> Self {
        self.on_update = Some(Box::new(f));
        self
    }

    pub fn on_relaunch(mut self, f: impl Fn(&mut S, &mut Tx) + 'static) -> Self {
        self.on_relaunch = Some(Box::new(f));
        self
    }

    pub fn on_details(mut self, f: impl Fn(&mut S, &mut Tx) + 'static) -> Self {
        self.on_details = Some(Box::new(f));
        self
    }

    /// Shows × when the update is not at work; it puts the badge away.
    pub fn on_close(mut self, f: impl Fn(&mut S, &mut Tx) + 'static) -> Self {
        self.on_close = Some(Box::new(f));
        self
    }

    pub fn build(self, k: &Kit) -> El {
        let c = &k.c;
        let version = |v: &str| match &self.app {
            Some(app) => format!("{app} {v}"),
            None => format!("Version {v}"),
        };
        let (title, tint, lead) = match &self.state {
            UpdateState::Available { version: v } => (
                format!("{} is available", version(v)),
                c.text_accent,
                icon(&DOWNLOAD, 16.0).color(c.text_accent),
            ),
            UpdateState::Progress(Some(done)) if done.is_finite() => (
                format!(
                    "Downloading update {}%",
                    // 100 is said only of the whole: 99.6% is still downloading.
                    ((done.clamp(0.0, 1.0) * 100.0).round() as u8).min(if *done < 1.0 {
                        99
                    } else {
                        100
                    })
                ),
                c.text_accent,
                ProgressCircle::new(*done).size(16.0).build(k),
            ),
            UpdateState::Progress(_) => (
                "Downloading update…".into(),
                c.text_accent,
                Spinner::new().size(14.0).color(c.text_accent).build(k),
            ),
            UpdateState::Installing => (
                "Installing update…".into(),
                c.text_accent,
                Spinner::new().size(14.0).color(c.text_accent).build(k),
            ),
            UpdateState::Done { version: v } => (
                format!("Updated to {v}"),
                c.success.fg,
                icon(&glyphs::CHECK, 16.0).color(c.success.fg),
            ),
            UpdateState::Failed => (
                "Update failed".into(),
                c.danger.fg,
                icon(&glyphs::CIRCLE_X, 16.0).color(c.danger.fg),
            ),
        };
        let title = self.title.unwrap_or(title);
        let button = |key: &str, label: &str, variant, f: Handler<S>| {
            Button::new(label)
                .variant(variant)
                .control_size(ControlSize::Small)
                .on_press_tx(f)
                .build(k)
                .key(key.to_owned())
        };
        let mut actions = Vec::new();
        match self.state {
            UpdateState::Available { .. } => {
                actions.extend(
                    self.on_update
                        .map(|f| button("update-now", "Update", ButtonVariant::Contrast, f)),
                );
            }
            UpdateState::Done { .. } => {
                actions.extend(
                    self.on_relaunch
                        .map(|f| button("relaunch", "Relaunch", ButtonVariant::Contrast, f)),
                );
            }
            UpdateState::Failed => {
                actions.extend(
                    self.on_details
                        .map(|f| button("update-details", "Details", ButtonVariant::Ghost, f)),
                );
                actions.extend(
                    self.on_update
                        .map(|f| button("update-now", "Try again", ButtonVariant::Contrast, f)),
                );
            }
            UpdateState::Progress(_) | UpdateState::Installing => {}
        }
        let working = matches!(
            self.state,
            UpdateState::Progress(_) | UpdateState::Installing
        );
        let close = self.on_close.filter(|_| !working).map(|f| {
            IconButton::new(k.glyph.close)
                .variant(IconButtonVariant::GhostMuted)
                .control_size(ControlSize::Small)
                .label("Dismiss")
                .on_press_tx(f)
                .build(k)
                .key("update-close")
        });
        let edge = rune_kit::over(k.alpha(tint, 0.3), c.layer_01);
        let fill = rune_kit::over(k.alpha(tint, 0.06), c.layer_01);
        let mut pill = row()
            .key(self.key)
            .role("status")
            .label(title.clone())
            .h(32.0)
            .pl(12.0)
            .pr(if actions.is_empty() && close.is_none() {
                14.0
            } else {
                4.0
            })
            .gap(8.0)
            .center_y()
            .radius(16.0)
            .fill(fill)
            .border(1.0, edge)
            .child(
                rune::el()
                    .size(16.0, 16.0)
                    .center()
                    .child(lead)
                    .a11y_hidden(),
            )
            .child(
                text(title)
                    .font(k.ty.ui_medium)
                    .color(tint)
                    .truncate()
                    .a11y_hidden(),
            )
            .children(actions)
            .children(close);
        if let Some(help) = self.help {
            pill = pill.help(help);
        }
        // A row across the window's bottom with the pill at its right end, so a title longer
        // than the window is cut short instead of pushing the pill out past the left edge.
        let strip = row()
            .pin(Some(self.inset), None, Some(self.inset), Some(self.inset))
            .justify_end()
            .child(k.elevate(pill, &k.elevation.floating).shrink());
        if self.reduced_motion {
            strip
        } else {
            strip
                .transition(Transition::move_edge(Edge::Bottom))
                .motion(rune::Spring::new(0.28, 0.0))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use rune::{Cx, Env, Runtime};

    #[derive(Default)]
    struct App {
        badge: Option<UpdateState>,
        pressed: Vec<&'static str>,
    }

    fn view(s: &App, _: &mut Cx<App>) -> El {
        let k = crate::kit(true);
        let layer = s.badge.clone().map(|state| {
            UpdateBadge::new("update", state)
                .app("clanka")
                .reduced_motion(true)
                .on_update(|s: &mut App, _| s.pressed.push("update"))
                .on_relaunch(|s: &mut App, _| s.pressed.push("relaunch"))
                .on_details(|s: &mut App, _| s.pressed.push("details"))
                .on_close(|s: &mut App, _| s.badge = None)
                .build(k)
        });
        rune_kit::root(rune::el(), layer)
    }

    fn runtime(state: UpdateState) -> Runtime<App> {
        let app = App {
            badge: Some(state),
            ..App::default()
        };
        let mut rt = Runtime::new(app, view, (600.0, 400.0), Env::new(true, 1.0));
        rt.frame(0.0);
        rt
    }

    /// The pill's title, its accessible label.
    fn title(rt: &Runtime<App>) -> Option<String> {
        rt.elements()
            .into_iter()
            .find(|e| e.key.as_deref() == Some("update"))
            .and_then(|e| e.label)
    }

    /// The button keys shown, in order.
    fn buttons(rt: &Runtime<App>) -> Vec<&'static str> {
        ["update-details", "update-now", "relaunch", "update-close"]
            .into_iter()
            .filter(|key| rt.find(key).is_some())
            .collect()
    }

    fn click(rt: &mut Runtime<App>, key: &str) {
        let (x, y) = rt.find(key).unwrap_or_else(|| panic!("no {key}"));
        rt.pointer_move(x, y);
        rt.pointer_down(x, y);
        rt.pointer_up(x, y);
        rt.frame(1.0 / 60.0);
    }

    #[test]
    fn each_state_says_where_the_update_stands_and_offers_its_buttons() {
        let v = || "0.7.0".to_owned();
        for (state, want_title, want_buttons) in [
            (
                UpdateState::Available { version: v() },
                "clanka 0.7.0 is available",
                &["update-now", "update-close"][..],
            ),
            // While it works there's nothing to press, not even ×.
            (UpdateState::Progress(None), "Downloading update…", &[]),
            (
                UpdateState::Progress(Some(0.126)),
                "Downloading update 13%",
                &[],
            ),
            (
                UpdateState::Progress(Some(1.7)),
                "Downloading update 100%",
                &[],
            ),
            // Not all of it yet, so not 100.
            (
                UpdateState::Progress(Some(0.996)),
                "Downloading update 99%",
                &[],
            ),
            (
                UpdateState::Progress(Some(-0.0)),
                "Downloading update 0%",
                &[],
            ),
            // 0 bytes of 0: no size to take a part of.
            (
                UpdateState::Progress(Some(f32::NAN)),
                "Downloading update…",
                &[],
            ),
            (UpdateState::Installing, "Installing update…", &[]),
            (
                UpdateState::Done { version: v() },
                "Updated to 0.7.0",
                &["relaunch", "update-close"],
            ),
            (
                UpdateState::Failed,
                "Update failed",
                &["update-details", "update-now", "update-close"],
            ),
        ] {
            let rt = runtime(state.clone());
            assert_eq!(title(&rt).as_deref(), Some(want_title), "{state:?}");
            assert_eq!(buttons(&rt), want_buttons, "{state:?}");
        }
    }

    #[test]
    fn the_buttons_call_their_handlers_and_close_puts_it_away() {
        let mut rt = runtime(UpdateState::Failed);
        click(&mut rt, "update-details");
        click(&mut rt, "update-now");
        assert_eq!(rt.state.pressed, ["details", "update"]);

        click(&mut rt, "update-close");
        rt.frame(2.0 / 60.0);
        assert_eq!(rt.state.badge, None);
        assert_eq!(rt.find("update"), None);
    }

    #[test]
    fn a_window_narrower_than_the_title_keeps_the_pill_inside_it() {
        // "clanka 0.7.0 is available" with its buttons is some 280 points wide.
        let app = App {
            badge: Some(UpdateState::Available {
                version: "0.7.0".into(),
            }),
            ..App::default()
        };
        let mut rt = Runtime::new(app, view, (240.0, 400.0), Env::new(true, 1.0));
        rt.frame(0.0);
        let pill = rt.presented("update").expect("the pill").0;
        // 16 points in from both sides, the title cut to what is left.
        assert_eq!([pill[0], pill[0] + pill[2]], [16.0, 240.0 - 16.0]);
        click(&mut rt, "update-now");
        assert_eq!(rt.state.pressed, ["update"]);
    }

    #[test]
    fn a_missing_handler_leaves_its_button_out() {
        let mut rt = Runtime::new(
            (),
            |_: &(), _: &mut Cx<()>| {
                let badge = UpdateBadge::<()>::new(
                    "update",
                    UpdateState::Available {
                        version: "0.7.0".into(),
                    },
                )
                .reduced_motion(true)
                .build(crate::kit(false));
                rune_kit::root(rune::el(), [badge])
            },
            (600.0, 400.0),
            Env::new(false, 1.0),
        );
        rt.frame(0.0);
        assert!(rt.find("update").is_some());
        assert!(rt.find("update-now").is_none());
        assert!(rt.find("update-close").is_none());
        // Without .app(), the title names the version alone.
        let label = rt
            .elements()
            .into_iter()
            .find(|e| e.key.as_deref() == Some("update"))
            .and_then(|e| e.label);
        assert_eq!(label.as_deref(), Some("Version 0.7.0 is available"));
    }
}
