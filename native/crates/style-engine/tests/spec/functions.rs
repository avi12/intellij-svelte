//! The functions of a value: the math of CSS Values 4 and 5, and the random and picked values.

use serde_json::json;
use style_engine::environment::Environment;
use style_engine::values::evaluate;
use style_engine::values::units::{Extent, Units};
use style_engine::values::{Context, Palette, SystemColors};

use crate::support::light;
use crate::support::styled;
use crate::support::translated;
use crate::support::wire_of;
use crate::support::Dom;
use crate::support::Styling;

const FONT_SIZE: f64 = 20.0;
const VIEWPORT_WIDTH: f64 = 800.0;
const VIEWPORT_HEIGHT: f64 = 400.0;

// A value worked out where 1em is 20px and the surface 800 by 400.
fn worked_out(value: &str) -> String {
    let units = Units {
        font_size: FONT_SIZE,
        viewport: Extent {
            width: VIEWPORT_WIDTH,
            height: VIEWPORT_HEIGHT,
        },
        ..Units::default()
    };
    let system = SystemColors::default();
    let context = Context {
        units: Some(&units),
        palette: Some(Palette {
            current: Some("#123456"),
            text: "canvastext",
            system: &system,
        }),
        ..Context::default()
    };
    evaluate(value, &context)
}

#[track_caller]
fn all_are(cases: &[(&str, &str)]) {
    for (written, expected) in cases {
        assert_eq!(worked_out(written), *expected, "{written}");
    }
}

#[test]
fn calc_adds_up_every_unit_of_one_kind() {
    all_are(&[
        ("calc(1em + 2px)", "22px"),
        ("calc(50vw / 2)", "200px"),
        ("calc(1e3px)", "1000px"),
        ("calc(1px - -2px)", "3px"),
        ("calc(1s + 200ms)", "1.2s"),
        ("calc(0.25turn + 10deg)", "100deg"),
        ("calc(1fr * 2)", "2fr"),
        ("calc(1dppx + 96dpi)", "2dppx"),
        ("calc((1px + (2px * 3)) * 2)", "14px"),
        ("calc(10px * 2px / 1px)", "20px"),
        ("calc(100px / 1em)", "5"),
        ("rgb(calc(255 / 2) 0 0)", "rgb(127.5 0 0)"),
        (
            "translate(calc(-50% - 2px), min(3px, 1px))",
            "translate(calc(-50% - 2px), 1px)",
        ),
    ]);
}

#[test]
fn a_percentage_stays_until_its_whole_is_known() {
    all_are(&[
        ("calc(100% - 1em)", "calc(100% - 20px)"),
        ("calc((100% - 20px) / 2)", "calc(50% - 10px)"),
        ("calc(50% + 50%)", "100%"),
        ("min(100%, 20em)", "min(100%, 400px)"),
        ("clamp(10px, 50%, 200px)", "max(10px, min(50%, 200px))"),
        (
            "calc(2 * min(50%, 10px) + 1px)",
            "calc(2 * min(50%, 10px) + 1px)",
        ),
        ("round(up, 50%, 1em)", "round(up, 50%, 20px)"),
    ]);
}

#[test]
fn stepped_and_signed_functions() {
    all_are(&[
        ("round(17px, 5px)", "15px"),
        ("round(up, 101px, 10px)", "110px"),
        ("round(down, -7px, 5px)", "-10px"),
        ("round(to-zero, -7px, 5px)", "-5px"),
        ("round(2.5)", "3"),
        ("round(line-width, 0.4px)", "1px"),
        ("round(line-width, 2.7px)", "2px"),
        ("mod(-18px, 5px)", "2px"),
        ("rem(-18px, 5px)", "-3px"),
        ("mod(1000deg, 360deg)", "280deg"),
        ("abs(-3px)", "3px"),
        ("sign(-3px)", "-1"),
    ]);
}

#[test]
fn angles_powers_and_constants() {
    all_are(&[
        ("sin(30deg)", "0.5"),
        ("cos(pi)", "-1"),
        ("tan(45deg)", "1"),
        ("calc(cos(90deg) * 1px)", "0px"),
        ("asin(1)", "90deg"),
        ("acos(0)", "90deg"),
        ("atan(1)", "45deg"),
        ("atan2(1px, -1px)", "135deg"),
        ("pow(2, 3)", "8"),
        ("sqrt(2)", "1.414214"),
        ("hypot(3px, 4px)", "5px"),
        ("log(8, 2)", "3"),
        ("exp(0)", "1"),
        ("calc(pi * 1rad)", "180deg"),
        ("calc(e)", "2.718282"),
        ("calc(infinity * 1px)", "33554432px"),
        ("calc(NaN * 1px)", "0px"),
    ]);
}

#[test]
fn clamp_progress_and_mixes() {
    all_are(&[
        ("clamp(4px, 2px, 8px)", "4px"),
        ("clamp(none, 10px, 5px)", "5px"),
        ("clamp(20px, 10px, none)", "20px"),
        ("progress(15px, 10px, 20px)", "0.5"),
        ("progress(25px, 10px, 20px)", "1"),
        ("progress(no-clamp 25px, 10px, 20px)", "1.5"),
        ("calc-mix(10px 25%, 30px)", "25px"),
    ]);
}

#[test]
fn what_is_no_calculation_is_left_as_written() {
    for written in [
        "calc(1px + 1deg)",
        "calc(10px * 2px)",
        "sin(1px)",
        "url(calc(1px))",
        "\"calc(1px + 1px)\"",
        "min()",
    ] {
        assert_eq!(worked_out(written), written);
    }
    // The parts of one that are known are worked out all the same.
    all_are(&[("calc(size * min(2, 3))", "calc(size * 2)")]);
}

#[test]
fn a_calculation_is_moved_into_the_range_of_its_property() {
    assert_eq!(translated("z-index", "3"), json!({"zIndex": 3}));
    let mut dom = Dom::default();
    let panel = dom.add("panel", &json!({}), None);
    let wire = |css: &str| styled(&format!("panel {{ {css} }}"), &dom, panel);
    assert_eq!(wire("z-index: calc(5 / 2)"), json!({"zIndex": 3}));
    assert_eq!(wire("z-index: 2.5"), json!({}));
    assert_eq!(wire("flex-grow: calc(1 - 3)")["flexGrow"], 0);
}

#[test]
fn a_fixed_draw_is_that_share_of_the_range() {
    all_are(&[
        ("random(fixed 0.5, 10px, 20px)", "15px"),
        ("random(fixed 0.99, 0, 10, 5)", "10"),
        ("random(fixed 0.5, 0, 10, infinity)", "0"),
        ("random(fixed 0, 100px, 0px)", "100px"),
        ("random-item(fixed 0.5, a, b c, d)", "b c"),
        (
            "random(fixed 0.5, 0%, 100px)",
            "calc(0% + 0.5 * max(0%, 100px + 0%))",
        ),
    ]);
}

#[test]
fn ident_puts_a_name_together() {
    all_are(&[
        ("ident(\"card-\" 2)", "card-2"),
        ("ident(-- tip calc(1 + 2))", "--tip3"),
        ("ident(\"a b\")", "a\\ b"),
        ("ident(1px)", "ident(1px)"),
    ]);
}

#[test]
fn media_queries_work_out_calculations() {
    let mut dom = Dom::default();
    let panel = dom.add("panel", &json!({}), None);
    let gap = |query: &str| {
        let css = format!("panel {{ gap: 1px }} @media ({query}) {{ panel {{ gap: 2px }} }}");
        styled(&css, &dom, panel)["rowGap"].clone()
    };
    assert_eq!(gap("min-width: calc(50em + 10px)"), 2);
    assert_eq!(gap("width >= calc(2 * 500px)"), 1);
    assert_eq!(gap("min-aspect-ratio: calc(4 / 2) / 2"), 2);
    assert_eq!(gap("max-resolution: calc(96dpi * 2)"), 2);
}

fn drawn(css: &str, seed: u64, element: u32) -> serde_json::Value {
    let mut dom = Dom::default();
    let first = dom.classed("panel", "a", None);
    let second = dom.classed("panel", "b", None);
    let mut styling = Styling::from_css(css);
    styling.environment = Environment {
        random_seed: seed,
        ..light()
    };
    styling.container_id = element;
    let is_first = element == 0;
    let drawing = if is_first { first } else { second };
    wire_of(&styling.compute(&dom, drawing))
}

#[test]
fn a_draw_is_shared_by_what_its_key_says() {
    let sizes = |key: &str| {
        let css = format!(
            "panel {{ width: random({key} 0px, 1000px); height: random({key} 0px, 1000px) }}"
        );
        let first = drawn(&css, 1, 0);
        let second = drawn(&css, 1, 1);
        // Styled again, an element keeps what it drew.
        assert_eq!(drawn(&css, 1, 0), first);
        assert_ne!(drawn(&css, 2, 0), first);
        [
            first["width"] == first["height"],
            first["width"] == second["width"],
        ]
    };
    assert_eq!(sizes(""), [false, false]);
    assert_eq!(sizes("auto,"), [false, false]);
    assert_eq!(sizes("--shared,"), [true, true]);
    assert_eq!(sizes("element-scoped,"), [true, false]);
    assert_eq!(sizes("property-scoped,"), [false, true]);
    assert_eq!(sizes("--name element-scoped,"), [true, false]);
}

#[test]
fn each_draw_of_one_value_is_its_own() {
    let wire = drawn(
        "panel { padding: random(0px, 1000px) random(0px, 1000px) }",
        1,
        0,
    );
    assert_ne!(wire["paddingTop"], wire["paddingRight"]);
    assert_eq!(wire["paddingTop"], wire["paddingBottom"]);
}
