//! Line height, opacity, text transforms and spacing, shadows and outlines.

use crate::support::{wire_of, Dom, Styling};
use serde_json::{json, Value};
use style_engine::values::explain_declaration;

fn translated(declarations: &str, tag: &str) -> (Value, String) {
    let mut dom = Dom::default();
    let target = dom.add(tag, &json!({ "style": declarations }), None);
    let result = Styling::from_css("").compute(&dom, target);
    (wire_of(&result), result.problems.join(","))
}

fn wire(declarations: &str) -> Value {
    translated(declarations, "label").0
}

#[test]
fn a_line_height_is_a_length_or_a_ratio_of_the_font_size() {
    assert_eq!(wire("line-height: 20px"), json!({"lineHeight": 20}));
    assert_eq!(wire("line-height: 1.5"), json!({"lineHeightRatio": 1.5}));
    assert_eq!(wire("line-height: 150%"), json!({"lineHeightRatio": 1.5}));
    assert_eq!(wire("line-height: normal"), json!({}));
    assert_eq!(wire("font: 12px/2 serif")["lineHeightRatio"], json!(2));
}

#[test]
fn opacity_is_held_between_none_and_all() {
    assert_eq!(wire("opacity: .5"), json!({"opacity": 0.5}));
    assert_eq!(wire("opacity: 40%"), json!({"opacity": 0.4}));
    assert_eq!(wire("opacity: 3"), json!({"opacity": 1}));
}

#[test]
fn reads_the_text_effects() {
    assert_eq!(
        wire("text-transform: uppercase; word-spacing: 4px; text-indent: -2px"),
        json!({"textTransform": "uppercase", "wordSpacing": 4, "textIndent": -2})
    );
}

/// `#00000080` as ARGB.
const HALF_BLACK: i32 = i32::MIN;

#[test]
fn a_shadow_keeps_its_lengths_color_and_side() {
    assert_eq!(
        wire("box-shadow: 0 2px 4px rgba(0, 0, 0, 0.5), inset 1px 1px 0 2px"),
        json!({"boxShadow": [
            {"x": 0, "y": 2, "blur": 4, "spread": 0, "color": HALF_BLACK, "isInset": false},
            {"x": 1, "y": 1, "blur": 0, "spread": 2, "color": null, "isInset": true}
        ]})
    );
    assert_eq!(
        wire("text-shadow: 1px 1px red"),
        json!({"textShadow": [
            {"x": 1, "y": 1, "blur": 0, "spread": 0, "color": -65_536, "isInset": false}
        ]})
    );
    assert_eq!(wire("box-shadow: none"), json!({"boxShadow": []}));
}

#[test]
fn an_outline_fills_in_what_is_left_out() {
    assert_eq!(
        wire("outline: 2px dashed red; outline-offset: 3px"),
        json!({"outlineWidth": 2, "outlineStyle": "dashed", "outlineColor": "#ff0000", "outlineOffset": 3})
    );
    assert_eq!(
        wire("outline: solid"),
        json!({"outlineWidth": 3, "outlineStyle": "solid"})
    );
    assert_eq!(wire("outline: none")["outlineWidth"], json!(0));
}

#[test]
fn says_what_a_value_lacks() {
    for (property, value) in [
        ("box-shadow", "red"),
        ("text-shadow", "1px 1px 1px 1px red"),
        ("word-spacing", "-1px"),
        ("line-height", "tall"),
        ("opacity", "half"),
    ] {
        assert!(
            explain_declaration(property, value).is_some(),
            "{property}: {value}"
        );
    }
}

#[test]
fn says_why_an_element_cannot_paint_one() {
    let (style, problems) = translated("text-transform: uppercase", "text-field");
    assert_eq!(style, json!({}));
    assert!(problems.contains("would change the value"), "{problems}");
    let (_, problems) = translated("opacity: .5", "web-view");
    assert!(problems.contains("native surface"), "{problems}");
}
