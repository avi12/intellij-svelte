//! Borders, corners, border pictures and outlines.

use crate::support::{contains, refused, styled, translated, Dom};
use serde_json::{json, Value};

const PICTURE: &str = "url(\"data:image/png;base64,AAAA\")";

fn panel(declarations: &str) -> Value {
    let mut dom = Dom::default();
    let target = dom.classed("panel", "a", None);
    styled(&format!(".a {{ {declarations} }}"), &dom, target)
}

fn pixels(amount: i32) -> Value {
    json!({"amount": amount, "isShare": false})
}

#[test]
fn a_border_keeps_its_style() {
    assert_eq!(
        translated("border", "2px dashed red"),
        json!({"borderWidth": 2, "borderColor": "#ff0000", "borderStyle": "dashed"})
    );
    assert_eq!(
        translated("border", "thick double"),
        json!({"borderWidth": 5, "borderStyle": "double"})
    );
    // What CSS gives a border with a style and no width
    assert_eq!(translated("border", "solid"), json!({"borderWidth": 3}));
    assert_eq!(
        translated("border", "hidden 4px"),
        json!({"borderWidth": 0})
    );
    assert_eq!(
        translated("border-left", "thin currentColor"),
        json!({"borderLeftWidth": 1, "borderLeftColor": "currentcolor", "borderLeftStyle": "solid"})
    );
}

#[test]
fn one_to_four_values_go_round_the_box() {
    assert_eq!(
        translated("border-width", "medium"),
        json!({"borderWidth": 3})
    );
    assert_eq!(
        translated("border-width", "1px 2px 3px"),
        json!({"borderTopWidth": 1, "borderRightWidth": 2, "borderBottomWidth": 3, "borderLeftWidth": 2})
    );
    assert_eq!(
        translated("border-style", "dotted groove"),
        json!({"borderTopStyle": "dotted", "borderRightStyle": "groove", "borderBottomStyle": "dotted", "borderLeftStyle": "groove"})
    );
    assert_eq!(
        translated("border-inline-color", "red blue"),
        json!({"borderLeftColor": "#ff0000", "borderRightColor": "#0000ff"})
    );
    contains(
        &refused("border-width", "1px 2px 3px 4px 5px"),
        "more than four",
    );
    contains(&refused("border-style", "wavy"), "groove");
}

#[test]
fn a_later_border_writes_over_all_it_stands_for() {
    let sides = "border-left: 3px dashed red; border-image: linear-gradient(red, blue) 1;";
    assert_eq!(
        panel(&format!(
            "border-style: dotted; {sides} border: 1px solid black"
        )),
        json!({"borderWidth": 1, "borderColor": "#000000"})
    );
    assert_eq!(
        panel("border-top-left-radius: 4px; border-radius: 2px"),
        json!({"borderRadius": 2})
    );
    assert_eq!(
        panel("border-left-style: dashed; border-style: dotted"),
        json!({"borderStyle": "dotted"})
    );
}

#[test]
fn corners_are_cut_in_px_or_a_share_and_one_by_one() {
    assert_eq!(
        translated("border-radius", "8px"),
        json!({"borderRadius": 8})
    );
    let half = json!({"amount": 0.5, "isShare": true});
    let round = json!({"x": half, "y": half});
    assert_eq!(
        translated("border-radius", "50%"),
        json!({"borderTopLeftRadius": round, "borderTopRightRadius": round, "borderBottomRightRadius": round, "borderBottomLeftRadius": round})
    );
    let written = translated("border-radius", "1px 2px/3px 4px 5px 6px");
    assert_eq!(
        written["borderTopLeftRadius"],
        json!({"x": pixels(1), "y": pixels(3)})
    );
    assert_eq!(
        written["borderBottomLeftRadius"],
        json!({"x": pixels(2), "y": pixels(6)})
    );
    assert_eq!(
        translated("border-end-start-radius", "1px 2px"),
        json!({"borderBottomLeftRadius": {"x": pixels(1), "y": pixels(2)}})
    );
    contains(&refused("border-radius", "-1px"), "radii");
}

#[test]
fn corners_follow_a_curve() {
    assert_eq!(
        translated("corner-shape", "squircle bevel"),
        json!({"cornerTopLeftShape": 2, "cornerTopRightShape": 0, "cornerBottomRightShape": 2, "cornerBottomLeftShape": 0})
    );
    assert_eq!(
        translated(
            "corner-top-shape",
            "superellipse(-1.5) superellipse(infinity)"
        ),
        json!({"cornerTopLeftShape": -1.5, "cornerTopRightShape": 64})
    );
    assert_eq!(
        translated("corner-end-start-shape", "notch"),
        json!({"cornerBottomLeftShape": -64})
    );
    contains(
        &refused("corner-left-shape", "round round round"),
        "each corner",
    );
}

#[test]
fn a_border_picture_is_cut_in_nine() {
    let written = translated(
        "border-image",
        &format!("{PICTURE} 30% 10 fill / 2 auto / 4px round space"),
    );
    assert_eq!(written["borderImageSource"]["kind"], "url");
    let share = json!({"amount": 0.3, "isShare": true});
    assert_eq!(
        written["borderImageSlice"],
        json!({"top": share, "right": pixels(10), "bottom": share, "left": pixels(10), "isFilled": true})
    );
    assert_eq!(
        written["borderImageWidth"],
        json!({"top": {"times": 2}, "right": null, "bottom": {"times": 2}, "left": null})
    );
    assert_eq!(written["borderImageOutset"]["left"], pixels(4));
    assert_eq!(written["borderImageRepeat"], json!(["round", "space"]));
    assert_eq!(
        translated("border-image", "none")["borderImageSlice"],
        Value::Null
    );
    contains(&refused("border-image-outset", "10%"), "numbers or lengths");
}

#[test]
fn an_outline_has_the_styles_of_a_border_and_the_focus_ring() {
    assert_eq!(
        translated("outline", "auto"),
        json!({"outlineWidth": 3, "outlineStyle": "auto", "outlineColor": null})
    );
    assert_eq!(
        translated("outline-width", "thin"),
        json!({"outlineWidth": 1})
    );
    assert_eq!(
        translated("outline-color", "currentColor"),
        json!({"outlineColor": null})
    );
    contains(&refused("outline-style", "hidden"), "ridge");
}
