//! Gradients, pictures, transforms, filters and the color functions.

use crate::support::translated;
use crate::support::{wire_of, Dom, Styling};
use serde_json::{json, Value};
use style_engine::values::{evaluate_value, explain_declaration, parse_color};

fn wire(declarations: &str) -> Value {
    let mut dom = Dom::default();
    let target = dom.add("panel", &json!({ "style": declarations }), None);
    wire_of(&Styling::from_css("").compute(&dom, target))
}

const RED: i32 = -65_536;
const BLUE: i32 = -16_776_961;

#[test]
fn reads_each_kind_of_gradient() {
    let image =
        |value: &str| wire(&format!("background-image: {value}"))["backgroundImage"][0].clone();
    assert_eq!(
        image("linear-gradient(red, blue 80%)"),
        json!({"kind": "linear", "angle": 180, "corner": null, "isRepeating": false, "stops": [
            {"color": RED, "position": null},
            {"color": BLUE, "position": {"amount": 0.8, "isShare": true}}
        ]})
    );
    assert_eq!(
        image("repeating-linear-gradient(to top right, red 0 4px, blue 4px 8px)"),
        json!({"kind": "linear", "angle": 0, "corner": [1, -1], "isRepeating": true, "stops": [
            {"color": RED, "position": {"amount": 0, "isShare": false}},
            {"color": RED, "position": {"amount": 4, "isShare": false}},
            {"color": BLUE, "position": {"amount": 4, "isShare": false}},
            {"color": BLUE, "position": {"amount": 8, "isShare": false}}
        ]})
    );
    assert_eq!(
        image("radial-gradient(circle at left, red, blue)"),
        json!({"kind": "radial", "isCircle": true, "extent": "farthest-corner", "radii": [],
        "center": {"x": {"amount": 0, "isShare": true}, "y": {"amount": 0.5, "isShare": true}},
        "isRepeating": false, "stops": [
            {"color": RED, "position": null},
            {"color": BLUE, "position": null}
        ]})
    );
    assert_eq!(
        image("conic-gradient(from 90deg, red, blue 180deg)"),
        json!({"kind": "conic", "from": 90,
        "center": {"x": {"amount": 0.5, "isShare": true}, "y": {"amount": 0.5, "isShare": true}},
        "isRepeating": false, "stops": [
            {"color": RED, "position": null},
            {"color": BLUE, "position": {"amount": 0.5, "isShare": true}}
        ]})
    );
    assert_eq!(
        image("url(\"data:image/png;base64,AAAA\")"),
        json!({"kind": "url", "uri": "data:image/png;base64,AAAA"})
    );
}

#[test]
fn the_background_shorthand_fills_every_layer_list() {
    assert_eq!(
        wire("background: linear-gradient(red, blue) center / cover no-repeat, white"),
        json!({
            "backgroundColor": "#ffffff",
            "backgroundImage": [{"kind": "linear", "angle": 180, "corner": null, "isRepeating": false, "stops": [
                {"color": RED, "position": null},
                {"color": BLUE, "position": null}
            ]}],
            "backgroundPosition": [{"x": {"amount": 0.5, "isShare": true}, "y": {"amount": 0.5, "isShare": true}}],
            "backgroundSize": [{"kind": "cover"}],
            "backgroundRepeat": ["no-repeat"],
        })
    );
}

#[test]
fn a_picture_the_host_cannot_load_is_explained() {
    let reason = explain_declaration("background-image", "url(logo.png)").unwrap();
    assert!(reason.contains("base64 data: URI"), "{reason}");
}

#[test]
fn reads_transforms_and_filters() {
    assert_eq!(
        wire(
            "transform: translate(4px, 50%) rotate(0.25turn) scale(2); transform-origin: top left"
        ),
        json!({
            "transform": [
                {"kind": "translate", "x": {"amount": 4, "isShare": false}, "y": {"amount": 0.5, "isShare": true}},
                {"kind": "rotate", "degrees": 90},
                {"kind": "scale", "x": 2, "y": 2}
            ],
            "transformOrigin": {"x": {"amount": 0, "isShare": true}, "y": {"amount": 0, "isShare": true}}
        })
    );
    assert_eq!(
        wire("filter: blur(2px) grayscale(50%) drop-shadow(1px 2px 3px red)"),
        json!({"filter": [
            {"kind": "blur", "radius": 2},
            {"kind": "grayscale", "amount": 0.5},
            {"kind": "drop-shadow", "x": 1, "y": 2, "blur": 3, "color": RED}
        ]})
    );
    assert!(explain_declaration("transform", "rotateX(10deg)")
        .unwrap()
        .contains("two dimensions"));
}

#[test]
fn reads_the_color_functions_and_mixes_in_other_spaces() {
    assert_eq!(
        parse_color("hsl(240, 100%, 50%)").as_deref(),
        Some("#0000ff")
    );
    assert_eq!(parse_color("oklab(0 0 0)").as_deref(), Some("#000000"));
    assert_eq!(
        parse_color("color(srgb 1 0 0 / 0.5)").as_deref(),
        Some("#ff000080")
    );
    assert_eq!(
        evaluate_value("color-mix(in hsl, red, blue)", false),
        "#ff00ff"
    );
    assert_eq!(
        evaluate_value("color-mix(in oklab, white, black)", false),
        "#636363"
    );
}

#[test]
fn an_svg_picture_is_a_background() {
    let written = translated(
        "background-image",
        "url(\"data:image/svg+xml;base64,PHN2Zy8+\")",
    );
    assert_eq!(
        written["backgroundImage"][0],
        json!({"kind": "url", "uri": "data:image/svg+xml;base64,PHN2Zy8+"})
    );
}
