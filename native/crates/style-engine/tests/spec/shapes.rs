//! Outlines an element is cut along, masks, and three dimensions.

use crate::support::{contains, refused, styled, translated, written_at, Dom};
use serde_json::{json, Value};
use style_engine::stylesheet::stylesheet_problems;
use style_engine::values::explain_declaration;

fn pixels(amount: i32) -> Value {
    json!({"amount": amount, "isShare": false})
}

fn share(amount: impl Into<Value>) -> Value {
    json!({"amount": amount.into(), "isShare": true})
}

// A calculation as the host reads it.
fn calc(sum: &str) -> Value {
    written_at(
        "background-position-x",
        &format!("calc({sum})"),
        "/backgroundPositionX/0",
    )
}

fn shape(value: &str) -> Value {
    written_at("clip-path", value, "/clipPath/shape")
}

#[test]
fn every_rectangle_is_how_far_its_sides_are_inside() {
    let expected = json!({"kind": "inset", "top": pixels(1), "right": pixels(2), "bottom": pixels(1), "left": pixels(2), "corners": null});
    assert_eq!(shape("inset(1px 2px)"), expected);
    assert_eq!(
        shape("rect(1px auto 9px 2px)"),
        json!({"kind": "inset", "top": pixels(1), "right": pixels(0), "bottom": calc("100% - 9px"), "left": pixels(2), "corners": null})
    );
    assert_eq!(shape("xywh(5px 5px 50% 10px)")["right"], calc("50% - 5px"));
    assert_eq!(
        shape("inset(0 round 4px)")["corners"][3],
        json!({"x": pixels(4), "y": pixels(4)})
    );
    assert_eq!(
        translated("clip", "rect(1px, 20px, 10px, 0)")["clip"]["shape"]["top"],
        pixels(1)
    );
}

#[test]
fn a_zero_with_no_unit_is_a_length_too() {
    assert_eq!(shape("xywh(0 0 50% 20px)")["bottom"], calc("100% - 20px"));
    assert_eq!(
        shape("rect(0 0 0 0)")["right"],
        json!({"amount": 1, "isShare": true})
    );
}

#[test]
fn round_shapes_and_polygons_keep_their_words() {
    assert_eq!(
        shape("circle(40% at left 10px)"),
        json!({"kind": "circle", "radii": [share(0.4)], "center": {"x": share(0), "y": pixels(10)}})
    );
    assert_eq!(
        shape("ellipse(farthest-side 10px)")["radii"],
        json!(["farthest-side", pixels(10)])
    );
    assert_eq!(shape("circle()")["radii"], json!(["closest-side"]));
    assert_eq!(
        shape("polygon(evenodd round 2px, 0 0, 100% 0, 50% 100%)"),
        json!({"kind": "polygon", "isEvenOdd": true, "round": 2, "points": [
            {"x": pixels(0), "y": pixels(0)},
            {"x": share(1), "y": pixels(0)},
            {"x": share(0.5), "y": share(1)}
        ]})
    );
    assert_eq!(
        translated("clip-path", "content-box circle()")["clipPath"]["box"],
        "content-box"
    );
    contains(&refused("clip-path", "polygon(1px)"), "polygon()");
    contains(&refused("clip-path", "circle() circle()"), "xywh()");
}

#[test]
fn a_path_is_drawn_in_absolute_commands() {
    let commands = shape("path(\"M1 2l3-1h.5v2q1 1 2 0t2 0a5 5 0 01 4 4z\")")["commands"].clone();
    let ops: Vec<&str> = commands
        .as_array()
        .unwrap()
        .iter()
        .map(|command| command["op"].as_str().unwrap())
        .collect();
    assert_eq!(
        ops,
        [
            "move",
            "line",
            "line",
            "line",
            "quadratic",
            "quadratic",
            "arc",
            "close"
        ]
    );
    assert_eq!(commands[1]["to"], json!({"x": pixels(4), "y": pixels(1)}));
    // A smooth curve starts where the one before it was heading
    assert_eq!(
        commands[5]["controls"][0],
        json!({"x": {"amount": 7.5, "isShare": false}, "y": pixels(2)})
    );
    assert_eq!(commands[6]["isClockwise"], true);
    assert_eq!(commands[6]["isLarge"], false);
    contains(&refused("clip-path", "path(\"L 1 1\")"), "path()");
}

#[test]
fn a_shape_is_drawn_in_the_units_of_css() {
    let commands = shape(
        "shape(evenodd from 0 0, line to 100% 0, vline by 50%, hline to right, \
         curve to 0 100% with 10px 10px from end / center, arc by -10px 0 of 5px cw large rotate 45deg, \
         smooth to bottom left, close)",
    )["commands"]
        .clone();
    assert_eq!(commands[2]["to"], json!({"x": share(1), "y": share(0.5)}));
    assert_eq!(commands[3]["to"]["x"], share(1));
    assert_eq!(
        commands[4]["controls"],
        json!([{"x": pixels(10), "y": calc("100% + 10px")}, {"x": share(0.5), "y": share(0.5)}])
    );
    assert_eq!(commands[5]["rotation"], 45);
    assert_eq!(commands[5]["isLarge"], true);
    assert_eq!(commands[7]["op"], "close");
    contains(&refused("clip-path", "shape(from 0 0)"), "shape()");
}

#[test]
fn a_border_can_follow_a_shape() {
    let written = translated("border-shape", "circle() half-border-box");
    assert_eq!(written["borderShape"][0]["box"], "half-border-box");
    let two = translated("border-shape", "inset(0) border-box circle() padding-box");
    assert_eq!(two["borderShape"][1]["shape"]["kind"], "circle");
}

#[test]
fn a_mask_lists_all_that_places_its_pictures() {
    let written = translated(
        "mask",
        "linear-gradient(black, transparent) center / 10px no-repeat content-box no-clip intersect luminance, none",
    );
    assert_eq!(written["maskImage"][1], Value::Null);
    assert_eq!(
        written["maskSize"][0],
        json!({"kind": "sides", "width": pixels(10), "height": null})
    );
    assert_eq!(written["maskRepeat"], json!(["no-repeat", "repeat"]));
    assert_eq!(written["maskOrigin"], json!(["content-box", "border-box"]));
    assert_eq!(written["maskClip"], json!(["no-clip", "border-box"]));
    assert_eq!(written["maskComposite"], json!(["intersect", "add"]));
    assert_eq!(written["maskMode"], json!(["luminance", "match-source"]));
    assert_eq!(
        translated("mask-clip", "padding"),
        json!({"maskClip": ["padding-box"]})
    );
    contains(&refused("mask-origin", "no-clip"), "border-box");
}

#[test]
fn turns_moves_and_sizes_in_three_dimensions() {
    assert_eq!(
        translated(
            "transform",
            "perspective(400px) rotateX(10deg) translateZ(5px) scaleZ(2)"
        ),
        json!({"transform": [
            {"kind": "perspective", "length": 400},
            {"kind": "rotate3d", "x": 1, "y": 0, "z": 0, "degrees": 10},
            {"kind": "translate3d", "x": pixels(0), "y": pixels(0), "z": 5},
            {"kind": "scale3d", "x": 1, "y": 1, "z": 2}
        ]})
    );
    // What stays in the plane is written as it always was
    assert_eq!(
        translated(
            "transform",
            "rotateZ(10deg) translate3d(1px, 2px, 0) scale3d(2, 2, 1)"
        ),
        translated("transform", "rotate(10deg) translate(1px, 2px) scale(2, 2)")
    );
    assert_eq!(translated("rotate", "y 90deg")["rotate"][0]["y"], 1);
    assert_eq!(
        translated("rotate", "1 1 0 90deg")["rotate"][0]["degrees"],
        90
    );
    assert_eq!(
        translated("translate", "1px 2px 3px")["translate"][0]["z"],
        3
    );
    assert_eq!(
        translated("transform-origin", "left top 4px")["transformOrigin"]["z"],
        4
    );
    assert_eq!(
        translated("perspective", "none"),
        json!({"perspective": null})
    );
    assert_eq!(translated("perspective", "0"), json!({"perspective": 1}));
    contains(&refused("transform", "rotateX(10)"), "3d forms");
}

#[test]
fn what_an_svg_names_elsewhere_cannot_be_found() {
    for (property, value) in [
        ("clip-path", "url(#cut)"),
        ("mask-image", "url(#mask)"),
        ("filter", "url(#noise)"),
        ("background-image", "paint(checkers)"),
    ] {
        let reason = explain_declaration(property, value).unwrap();
        contains(&reason, "cannot work here");
    }
}

#[test]
fn what_cannot_be_found_is_warned_about_and_a_wrong_name_still_fails() {
    let css = ".a { filter: url(#noise) } .b { mask-type: alpha } .c { mask-imag: url(#noise) }";
    let found = stylesheet_problems(css, "a.css", None);
    assert_eq!(found.warnings.len(), 2, "{:?}", found.warnings);
    assert_eq!(found.errors.len(), 1, "{:?}", found.errors);
}

#[test]
fn a_prefixed_name_is_the_standard_one() {
    let mut dom = Dom::default();
    let target = dom.classed("panel", "a", None);
    let written = styled(".a { -webkit-clip-path: circle() }", &dom, target);
    assert_eq!(written["clipPath"]["shape"]["kind"], "circle");
}
