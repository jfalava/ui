//! Underline tabs, as jfa.dev draws them: plain labels on a hairline across the page, the
//! selected one in the base ink over an accent underline, the others muted until hovered.

use rune::{El, Tx, col, el, row, text};
use rune_kit::Kit;
use rune_kit::headless::{TabItem, Tabs as Headless};

type Handler<S> = Box<dyn Fn(&mut S, usize, &mut Tx)>;

/// `Tabs::new("companion").label("Companion").tabs(["Overview", "Memories"]).selected(i)
/// .on_select(|s, i, tx| ..).build(k)`: a full-width tablist keyed `{key}-tablist`, holding a
/// tab keyed `{key}-tab-{i}` per label, with rune-kit's tab roles, arrow keys, and Return or
/// Space. Draw the selected tab's content under it yourself, keyed `{key}-panel-{i}` with
/// `.role("tabpanel")`: the tab names that key as what it controls, and a screen reader is told
/// so only when an element has it.
pub struct Tabs<S> {
    key: String,
    label: Option<String>,
    tabs: Vec<String>,
    selected: usize,
    on_select: Option<Handler<S>>,
}

impl<S: 'static> Tabs<S> {
    pub fn new(key: impl Into<String>) -> Self {
        Tabs {
            key: key.into(),
            label: None,
            tabs: Vec::new(),
            selected: 0,
            on_select: None,
        }
    }

    /// The tablist's accessible name.
    pub fn label(mut self, name: impl Into<String>) -> Self {
        self.label = Some(name.into());
        self
    }

    pub fn tab(mut self, label: impl Into<String>) -> Self {
        self.tabs.push(label.into());
        self
    }

    pub fn tabs(mut self, labels: impl IntoIterator<Item = impl Into<String>>) -> Self {
        self.tabs.extend(labels.into_iter().map(Into::into));
        self
    }

    /// The selected tab's index, 0 unless set.
    pub fn selected(mut self, index: usize) -> Self {
        self.selected = index;
        self
    }

    /// Called with a tab's index when it is clicked, reached with the arrow keys, or pressed
    /// with Return or Space. Without it the tabs take no input.
    pub fn on_select(mut self, f: impl Fn(&mut S, usize, &mut Tx) + 'static) -> Self {
        self.on_select = Some(Box::new(f));
        self
    }

    pub fn build(self, k: &Kit) -> El {
        let (base, muted, accent, font) = (
            k.c.text_base,
            k.c.text_muted,
            k.c.text_accent,
            k.ty.body_medium,
        );
        let mut tabs = Headless::new(self.key)
            .selected(self.selected)
            .tablist(
                row()
                    .w_full()
                    .gap(24.0)
                    .border_sides([0.0, 0.0, 1.0, 0.0], k.c.border_weak),
            )
            .tabs(
                self.tabs
                    .into_iter()
                    .enumerate()
                    .map(|(i, l)| TabItem::new(i.to_string(), l)),
            )
            .render_tab(move |t| {
                let underline = el().key("underline").w_full().h(2.0).radius(1.0);
                col()
                    .hover_group()
                    .gap(8.0)
                    .child(
                        text(t.label.to_owned())
                            .key("label")
                            .font(font)
                            .color(if t.selected { base } else { muted })
                            .group_color(base),
                    )
                    .child(if t.selected {
                        underline.fill(accent)
                    } else {
                        underline
                    })
            });
        if let Some(name) = self.label {
            tabs = tabs.label(name);
        }
        if let Some(f) = self.on_select {
            tabs = tabs.on_select_tx(move |s: &mut S, i, _, tx| f(s, i, tx));
        }
        tabs.build_parts().0
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use rune::{Cx, Env, Key, KeyEvent, Mods, Runtime};

    #[derive(Default)]
    struct App {
        selected: usize,
        picked: Vec<usize>,
    }

    // Labels of different lengths, so an underline as wide as some other box shows.
    const LABELS: [&str; 3] = ["Overview", "Memories and dreams", "Log"];

    fn view(s: &App, _: &mut Cx<App>) -> El {
        let k = crate::kit(true);
        // items_start, so the strip spans the page only by its own width.
        col()
            .key("page")
            .w_full()
            .padding(20.0)
            .items_start()
            .child(
                Tabs::new("companion")
                    .label("Companion")
                    .tabs(LABELS)
                    .selected(s.selected)
                    .on_select(|s: &mut App, i, _| {
                        s.selected = i;
                        s.picked.push(i);
                    })
                    .build(k),
            )
    }

    fn runtime() -> Runtime<App> {
        let mut rt = Runtime::new(App::default(), view, (600.0, 200.0), Env::new(true, 1.0));
        rt.frame(0.0);
        rt
    }

    fn rect(rt: &Runtime<App>, key: &str) -> [f32; 4] {
        rt.presented(key).unwrap_or_else(|| panic!("no {key}")).0
    }

    fn press(rt: &mut Runtime<App>, key: Key) {
        rt.key(KeyEvent {
            key,
            mods: Mods::default(),
        });
        rt.frame(1.0 / 60.0);
    }

    #[test]
    fn clicking_a_tab_selects_it_by_index() {
        let mut rt = runtime();
        let (x, y) = rt.find("companion-tab-2").expect("the third tab");
        rt.pointer_move(x, y);
        rt.pointer_down(x, y);
        rt.pointer_up(x, y);
        rt.frame(1.0 / 60.0);
        assert_eq!(rt.state.picked, [2]);

        let tree = rt.accessibility_json();
        let list = &tree.to_string();
        assert!(list.contains("\"tab-list\""), "the strip is a tablist");
    }

    #[test]
    fn the_arrow_keys_move_the_selection() {
        let mut rt = runtime();
        rt.update(|_, tx| tx.focus("companion-tab-0", true));
        rt.frame(1.0 / 60.0);
        press(&mut rt, Key::Right);
        press(&mut rt, Key::Right);
        press(&mut rt, Key::Left);
        assert_eq!(rt.state.picked, [1, 2, 1]);
        assert_eq!(rt.state.selected, 1);
    }

    #[test]
    fn only_the_selected_tab_is_underlined_across_its_label() {
        let mut rt = runtime();
        rt.update(|s, _| s.selected = 1);
        rt.frame(1.0 / 60.0);
        rt.settle_all();
        rt.frame(1.0 / 60.0);
        let accent = crate::kit(true).c.text_accent;
        let filled: Vec<bool> = rt
            .elements()
            .into_iter()
            .filter(|e| e.key.as_deref() == Some("underline"))
            .map(|e| e.fill == accent)
            .collect();
        assert_eq!(filled, [false, true, false]);

        for i in 0..LABELS.len() {
            let label = rect(&rt, &format!("companion-tab-{i}/label"));
            let underline = rect(&rt, &format!("companion-tab-{i}/underline"));
            assert!(
                (underline[0] - label[0]).abs() < 0.5,
                "tab {i} starts with its label"
            );
            assert!(
                (underline[2] - label[2]).abs() < 0.5,
                "tab {i}: underline {underline:?}, label {label:?}"
            );
        }
    }

    #[test]
    fn the_hairline_runs_across_the_whole_strip() {
        let rt = runtime();
        let list = rt
            .elements()
            .into_iter()
            .find(|e| e.key.as_deref() == Some("companion-tablist"))
            .expect("the tablist");
        assert_eq!(list.border_color, Some(crate::kit(true).c.border_weak));
        // The page's width less its padding, not the tabs' width.
        assert_eq!(list.rect[2], 600.0 - 40.0);
        let last = rect(&rt, "companion-tab-2");
        assert!(last[0] + last[2] < 600.0 - 40.0);
    }
}
