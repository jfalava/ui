//! The glyph sets are `@jfalava/ui-effect-cli`'s, read from its source in this
//! repository: a symbol changed on one side and not the other fails here.

use jfalava_ui_clap::glyphs::{GlyphSet, Glyphs};
use std::collections::BTreeMap;

/// Every field, by its TypeScript name. The pattern names every field, so a
/// field added here and not to the list fails to compile.
fn fields(glyphs: &Glyphs) -> BTreeMap<&'static str, String> {
    let Glyphs {
        success,
        failure,
        info,
        note,
        warning,
        error,
        activity,
        item,
        detail,
        bullet,
        bar_complete,
        bar_incomplete,
        ellipsis,
        none,
        pointer,
        pointer_small,
        checkbox_on,
        checkbox_off,
        arrow_up,
        arrow_down,
        box_drawing,
    } = *glyphs;
    BTreeMap::from([
        ("success", success.to_owned()),
        ("failure", failure.to_owned()),
        ("info", info.to_owned()),
        ("note", note.to_owned()),
        ("warning", warning.to_owned()),
        ("error", error.to_owned()),
        ("activity", activity.to_owned()),
        ("item", item.to_owned()),
        ("detail", detail.to_owned()),
        ("bullet", bullet.to_owned()),
        ("barComplete", bar_complete.to_owned()),
        ("barIncomplete", bar_incomplete.to_owned()),
        ("ellipsis", ellipsis.to_owned()),
        ("none", none.to_owned()),
        ("pointer", pointer.to_owned()),
        ("pointerSmall", pointer_small.to_owned()),
        ("checkboxOn", checkbox_on.to_owned()),
        ("checkboxOff", checkbox_off.to_owned()),
        ("arrowUp", arrow_up.to_owned()),
        ("arrowDown", arrow_down.to_owned()),
        ("boxDrawing", box_drawing.to_string()),
    ])
}

/// The `name: { key: "value", … }` block of `glyphSets` in style.ts, as
/// written there: one `key: value,` a line, strings in double quotes.
fn typescript(source: &str, name: &str) -> BTreeMap<String, String> {
    let table = source
        .split_once("export const glyphSets")
        .expect("style.ts exports glyphSets")
        .1;
    let block = table
        .split_once(&format!("\n  {name}: {{\n"))
        .unwrap_or_else(|| panic!("glyphSets has no {name}"))
        .1
        .split_once("\n  },")
        .expect("the set ends")
        .0;
    block
        .lines()
        .map(|line| {
            let (key, value) = line.trim().split_once(": ").expect("a key and a value");
            let value = value.trim_end_matches(',');
            let value = value
                .strip_prefix('"')
                .and_then(|value| value.strip_suffix('"'))
                .unwrap_or(value);
            (key.to_owned(), value.to_owned())
        })
        .collect()
}

#[test]
fn every_glyph_set_is_ui_effect_clis() {
    let path = concat!(env!("CARGO_MANIFEST_DIR"), "/../effect-cli/src/style.ts");
    let source = std::fs::read_to_string(path).expect("effect-cli is beside this crate");
    for set in GlyphSet::ALL {
        let ours: BTreeMap<String, String> = fields(set.glyphs())
            .into_iter()
            .map(|(key, value)| (key.to_owned(), value))
            .collect();
        assert_eq!(ours, typescript(&source, set.name()), "{}", set.name());
    }
}

/// `text` as runs of text and the sorted styles on them, adjacent equal runs
/// merged, so the fixture's colour cases compare what is styled, not which
/// code ends a style.
fn runs(text: &str) -> Vec<(String, Vec<String>)> {
    let on = |code: &str| match code {
        "1" => Some("bold"),
        "2" => Some("dim"),
        "31" => Some("red"),
        "32" => Some("green"),
        "33" => Some("yellow"),
        "34" => Some("blue"),
        "36" => Some("cyan"),
        _ => None,
    };
    let mut out: Vec<(String, Vec<String>)> = Vec::new();
    let mut active = std::collections::BTreeSet::new();
    let mut rest = text;
    while !rest.is_empty() {
        if let Some(after) = rest.strip_prefix("\x1b[") {
            let end = after.find('m').expect("an SGR sequence ends in m");
            for code in after[..end].split(';') {
                match code {
                    "" | "0" => active.clear(),
                    "22" => active.retain(|style| !matches!(*style, "bold" | "dim")),
                    "39" => active.retain(|style| matches!(*style, "bold" | "dim")),
                    code => active.extend(on(code)),
                }
            }
            rest = &after[end + 1..];
        } else {
            let end = rest.find('\x1b').unwrap_or(rest.len());
            let styles: Vec<String> = active.iter().map(|style| (*style).to_owned()).collect();
            match out.last_mut() {
                Some((text, last)) if *last == styles => text.push_str(&rest[..end]),
                _ => out.push((rest[..end].to_owned(), styles)),
            }
            rest = &rest[end..];
        }
    }
    out
}

/// The status lines against effect-cli/test/fixtures/lines.json, which
/// effect-cli/test/lines.test.ts reads too: both sides write the same lines.
#[test]
fn every_status_line_is_ui_effect_clis() {
    use jfalava_ui_clap::{paint::Paint, style::Ui};
    use serde_json::Value;

    let path = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../effect-cli/test/fixtures/lines.json"
    );
    let fixture: Value = serde_json::from_str(
        &std::fs::read_to_string(path).expect("effect-cli is beside this crate"),
    )
    .expect("lines.json is JSON");
    let cases = fixture["cases"].as_array().expect("lines.json has cases");
    assert!(!cases.is_empty());
    for case in cases {
        let field = |key: &str| case[key].as_str().expect("a string field").to_owned();
        let (set, method, input) = (field("set"), field("method"), field("input"));
        let color = case["color"].as_bool().expect("color is true or false");
        let expected: Vec<(String, Vec<String>)> =
            serde_json::from_value(case["runs"].clone()).expect("runs are [text, styles]");
        let set = GlyphSet::ALL
            .into_iter()
            .find(|known| known.name() == set)
            .unwrap_or_else(|| panic!("no glyph set {set}"));
        let ui = Ui::new(set, Paint { marks: true, color });
        let written = match method.as_str() {
            "success" => ui.success(&input),
            "info" => ui.info(&input),
            "note" => ui.note(&input),
            "warning" => ui.warning(&input),
            "error" => ui.error(&input),
            "failed" => ui.failed(&input),
            "hint" => ui.hint(&input),
            "key" => ui.key(&input),
            "hash" => ui.hash(&input),
            "muted" => ui.muted(&input),
            "heading" => ui.heading(&input),
            other => panic!("no method {other}"),
        };
        let what = format!("{} {method}, colour {color}: {input:?}", set.name());
        if color {
            assert_eq!(runs(&written), expected, "{what}");
        } else {
            let whole: String = expected.into_iter().map(|(text, _)| text).collect();
            assert_eq!(written, whole, "{what}");
        }
    }
}
