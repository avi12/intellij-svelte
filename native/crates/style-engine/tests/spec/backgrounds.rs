//! Gradients, pictures, transforms, filters and the color functions.

use crate::support::{translated, written_at};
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

// A calculation as the host reads it.
fn calc(sum: &str) -> Value {
    written_at(
        "background-position-x",
        &format!("calc({sum})"),
        "/backgroundPositionX/0",
    )
}

fn image(value: &str) -> Value {
    written_at("background-image", value, "/backgroundImage/0")
}

#[test]
fn a_gradient_goes_through_another_color_space() {
    let stops = image("linear-gradient(in hsl longer hue to right, red, blue)");
    assert_eq!(stops["corner"], json!([1, 0]));
    let ramp = stops["stops"][0]["ramp"].as_array().unwrap();
    // Half way round the long side of the circle from red to blue is green
    assert_eq!(ramp[7], json!(-16_711_936));
    assert_eq!(stops["stops"][1].get("ramp"), None);
    assert_eq!(
        image("linear-gradient(red, blue)")["stops"][0].get("ramp"),
        None
    );
    assert!(
        image("linear-gradient(oklch(60% 0.2 20), blue)")["stops"][0]
            .get("ramp")
            .is_some()
    );
    assert!(image("linear-gradient(red, transparent)")["stops"][0]
        .get("ramp")
        .is_some());
}

#[test]
fn a_color_beyond_what_a_screen_shows_blends_as_itself() {
    // Its hex is what the screen shows of it, and would bend the way to the next color
    let written = "color(display-p3 0 1 0)";
    let ramp = |from: &str| {
        image(&format!("linear-gradient(in oklab, {from}, blue)"))["stops"][0]["ramp"].clone()
    };
    let hex = parse_color(written).unwrap();
    assert_ne!(ramp(written), ramp(&hex));
}

#[test]
fn a_hint_stands_between_two_stops_and_one_stop_is_enough() {
    let stops = image("linear-gradient(red, 30%, currentcolor)")["stops"].clone();
    assert_eq!(
        stops[1],
        json!({"isHint": true, "position": {"amount": 0.3, "isShare": true}})
    );
    assert_eq!(stops[2], json!({"color": null, "position": null}));
    assert_eq!(
        image("conic-gradient(red)")["stops"]
            .as_array()
            .unwrap()
            .len(),
        2
    );
    for wrong in [
        "linear-gradient(30%, red)",
        "linear-gradient(red, 10%, 20%, blue)",
        "linear-gradient()",
    ] {
        assert!(
            explain_declaration("background-image", wrong).is_some(),
            "{wrong}"
        );
    }
}

#[test]
fn a_picture_is_made_of_others() {
    let set = image("image-set(url(\"data:image/png;base64,AA\") 1x, linear-gradient(red, blue) 2dppx, url(\"data:image/png;base64,BB\") type(\"image/avif\"))");
    assert_eq!(set["options"].as_array().unwrap().len(), 2);
    assert_eq!(set["options"][1]["resolution"], 2);
    let faded = image("cross-fade(red 20%, linear-gradient(red, blue), blue)");
    assert_eq!(faded["parts"][0]["share"], json!(0.2));
    assert_eq!(faded["parts"][2]["share"], json!(0.4));
    let filtered = image("filter(linear-gradient(red, blue), blur(2px))");
    assert_eq!(filtered["filters"], json!([{"kind": "blur", "radius": 2}]));
}

#[test]
fn a_layer_says_its_boxes_and_whether_it_scrolls() {
    let written = translated(
        "background",
        "linear-gradient(red, blue) right 10px top / 4px fixed content-box text, currentcolor",
    );
    assert_eq!(written["backgroundColor"], "currentcolor");
    assert_eq!(written["backgroundPosition"][0]["x"], calc("100% - 10px"));
    assert_eq!(written["backgroundAttachment"], json!(["fixed", "scroll"]));
    assert_eq!(
        written["backgroundOrigin"],
        json!(["content-box", "padding-box"])
    );
    // The color is cut to the box of its own layer, the last one
    assert_eq!(written["backgroundClip"], json!(["text", "border-box"]));
    assert_eq!(
        translated("background", "red padding-box")["backgroundClip"],
        json!(["padding-box"])
    );
}

#[test]
fn one_direction_of_a_position_wins_until_a_later_position() {
    assert_eq!(
        wire("background-position: 0 0; background-position-x: right 4px"),
        json!({
            "backgroundPosition": [{"x": {"amount": 0, "isShare": false}, "y": {"amount": 0, "isShare": false}}],
            "backgroundPositionX": [calc("100% - 4px")]
        })
    );
    assert_eq!(
        wire("background-position-x: 4px; background-position: center")["backgroundPositionX"],
        Value::Null
    );
}

#[test]
fn a_picture_repeats_one_way_across_and_another_down() {
    assert_eq!(
        translated("background-repeat", "round space, no-repeat repeat, space"),
        json!({"backgroundRepeat": ["round space", "repeat-y", "space"]})
    );
    assert!(explain_declaration("background-repeat", "repeat-x round").is_some());
}
