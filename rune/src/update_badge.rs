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
    /// Downloading: done as a fraction from 0 to 1 when the size is known, else a spinner.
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
/// right, [`inset`](UpdateBadge::inset) points in.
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

    /// A tooltip on the pill, also its accessible description; `None` for none.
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
            UpdateState::Progress(Some(done)) => (
                format!(
                    "Downloading update {}%",
                    (done.clamp(0.0, 1.0) * 100.0).round()
                ),
                c.text_accent,
                ProgressCircle::new(*done).size(16.0).build(k),
            ),
            UpdateState::Progress(None) => (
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
        pill = k.elevate(pill, &k.elevation.floating).pin(
            None,
            None,
            Some(self.inset),
            Some(self.inset),
        );
        if self.reduced_motion {
            pill
        } else {
            pill.transition(Transition::move_edge(Edge::Bottom))
                .motion(rune::Spring::new(0.28, 0.0))
        }
    }
}
