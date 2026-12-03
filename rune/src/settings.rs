//! Grouped settings rows, as macOS settings windows draw them: a heading above a surface holding
//! rows split by hairlines.

use rune::{El, TextStyle, col, el, hairline, row, text};
use rune_kit::Kit;

/// The rows' padding, across and down. The heading and the hairlines are inset by `PAD_X` too,
/// so they line up with the rows' text.
const PAD_X: f32 = 14.0;
const PAD_Y: f32 = 11.0;

/// A heading and a surface of [`SettingsRow`]s:
/// `SettingsGroup::titled("Appearance").row(SettingsRow::new("Theme").control(c)).build(k)`.
/// What [`build`](SettingsGroup::build) returns is a full-width column, so a key can follow.
#[derive(Default)]
pub struct SettingsGroup {
    title: Option<String>,
    rows: Vec<SettingsRow>,
}

impl SettingsGroup {
    pub fn new() -> SettingsGroup {
        SettingsGroup::default()
    }

    /// `SettingsGroup::new().title(t)`.
    pub fn titled(t: impl Into<String>) -> SettingsGroup {
        SettingsGroup::new().title(t)
    }

    /// The heading above the surface, 13 points semibold in the muted colour.
    pub fn title(mut self, t: impl Into<String>) -> Self {
        self.title = Some(t.into());
        self
    }

    pub fn row(mut self, r: SettingsRow) -> Self {
        self.rows.push(r);
        self
    }

    pub fn rows(mut self, rows: impl IntoIterator<Item = SettingsRow>) -> Self {
        self.rows.extend(rows);
        self
    }

    pub fn build(self, k: &Kit) -> El {
        let heading = self.title.map(|t| {
            text(t)
                .key("heading")
                .font(TextStyle {
                    weight: 600.0,
                    ..k.ty.ui
                })
                .color(k.c.text_muted)
                .ml(PAD_X)
        });
        let mut surface = col()
            .w_full()
            .fill(k.c.layer_01)
            .border(1.0, k.c.border_weak)
            .radius(k.radius.xl);
        for (i, r) in self.rows.into_iter().enumerate() {
            if i > 0 {
                surface = surface.child(
                    hairline(k.c.border_weak)
                        .key(format!("divider-{i}"))
                        .mx(PAD_X)
                        .a11y_hidden(),
                );
            }
            surface = surface.child(r.build(k));
        }
        col().w_full().gap(8.0).children(heading).child(surface)
    }
}

/// One setting: a title, a muted description that wraps, an element before the text (a status
/// dot) and a control on the right, all but the title optional.
pub struct SettingsRow {
    title: String,
    description: Option<String>,
    leading: Option<El>,
    control: Option<El>,
    key: Option<String>,
}

impl SettingsRow {
    pub fn new(title: impl Into<String>) -> SettingsRow {
        SettingsRow {
            title: title.into(),
            description: None,
            leading: None,
            control: None,
            key: None,
        }
    }

    pub fn description(mut self, d: impl Into<String>) -> Self {
        self.description = Some(d.into());
        self
    }

    /// Drawn before the text, centred on the title's line however far the description wraps.
    pub fn leading(mut self, e: El) -> Self {
        self.leading = Some(e);
        self
    }

    /// Drawn on the right, centred on the row's height.
    pub fn control(mut self, e: El) -> Self {
        self.control = Some(e);
        self
    }

    pub fn key(mut self, key: impl Into<String>) -> Self {
        self.key = Some(key.into());
        self
    }

    fn build(self, k: &Kit) -> El {
        let leading = self
            .leading
            .map(|e| el().key("leading").h(k.ty.ui.line_height).center().child(e));
        let description = self.description.map(|d| {
            text(d)
                .key("description")
                .font(k.ty.caption())
                .color(k.c.text_muted)
                .wrap()
                .w_full()
        });
        let words = col()
            .grow(1.0)
            .min_w(0.0)
            .gap(2.0)
            .child(
                text(self.title)
                    .key("title")
                    .font(k.ty.ui)
                    .color(k.c.text_base)
                    .wrap()
                    .w_full(),
            )
            .children(description);
        let r = row()
            .w_full()
            .px(PAD_X)
            .py(PAD_Y)
            .gap(14.0)
            .items_start()
            .children(leading)
            .child(words)
            .children(self.control.map(El::self_center));
        match self.key {
            Some(key) => r.key(key),
            None => r,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use rune::{Cx, Env, Runtime};

    const LONG: &str = "Follow macOS, or keep Clanka light or dark whatever the system does, \
                        which takes more than one line in a narrow window.";

    fn view(_: &(), _: &mut Cx<()>) -> El {
        let k = crate::kit(true);
        let dot = el()
            .key("dot")
            .size(8.0, 8.0)
            .radius(4.0)
            .fill(k.c.success.fg);
        let control = el().key("switch").size(38.0, 22.0).fill(k.c.layer_02);
        SettingsGroup::titled("Appearance")
            .row(
                SettingsRow::new("Theme")
                    .description(LONG)
                    .leading(dot)
                    .control(control)
                    .key("theme"),
            )
            .row(SettingsRow::new("Accent colour").key("accent"))
            .row(SettingsRow::new("Play sounds").key("sounds"))
            .build(k)
            .key("group")
    }

    fn rect(rt: &Runtime<()>, key: &str) -> [f32; 4] {
        rt.presented(key).unwrap_or_else(|| panic!("no {key}")).0
    }

    fn mid_y(r: [f32; 4]) -> f32 {
        r[1] + r[3] / 2.0
    }

    #[test]
    fn a_row_wraps_its_description_and_aligns_its_dot_and_control() {
        let mut rt = Runtime::new((), view, (360.0, 400.0), Env::new(true, 1.0));
        rt.frame(0.0);
        let row = rect(&rt, "theme");
        let title = rect(&rt, "theme/title");
        let description = rect(&rt, "theme/description");
        let dot = rect(&rt, "theme/leading/dot");
        let control = rect(&rt, "theme/switch");

        assert!(
            description[3] > 16.0,
            "the description wraps: {description:?}"
        );
        assert!(
            description[0] + description[2] <= control[0] - 14.0,
            "the text stops short of the control"
        );
        assert!(dot[0] + dot[2] <= title[0], "the dot comes first");
        // The dot on the title's line, not the middle of a row the description makes taller.
        assert!((mid_y(dot) - mid_y(title)).abs() < 0.5, "{dot:?} {title:?}");
        assert!(
            (mid_y(control) - mid_y(row)).abs() < 0.5,
            "{control:?} {row:?}"
        );
        assert_eq!(row[0] + row[2] - (control[0] + control[2]), 14.0);
    }

    #[test]
    fn a_group_has_its_heading_and_a_hairline_between_each_two_rows() {
        let mut rt = Runtime::new((), view, (360.0, 400.0), Env::new(true, 1.0));
        rt.frame(0.0);
        let heading = rect(&rt, "group/heading");
        assert!(
            heading[1] + heading[3] <= rect(&rt, "theme")[1],
            "the heading is above"
        );
        assert_eq!(rt.find("accent/description"), None);
        assert_eq!(rt.find("accent/leading"), None);

        let dividers: Vec<_> = (0..4)
            .filter(|i| rt.find(&format!("group/divider-{i}")).is_some())
            .collect();
        assert_eq!(dividers, [1, 2]);
        let divider = rect(&rt, "group/divider-1");
        assert!(divider[1] >= rect(&rt, "theme")[1] + rect(&rt, "theme")[3]);
        assert!(divider[1] + divider[3] <= rect(&rt, "accent")[1]);

        let elements = rt.elements();
        let texts: Vec<_> = elements.iter().filter_map(|e| e.text.as_deref()).collect();
        assert!(texts.contains(&"Appearance"));
        assert!(texts.contains(&"Accent colour"));
    }
}
