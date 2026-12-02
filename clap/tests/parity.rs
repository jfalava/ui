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
