//! Every CSS length unit, and `@supports`, in a component's style.

use std::collections::HashMap;
use std::sync::Arc;

const SCREEN_WIDTH: f64 = 800.0;
const SCREEN_HEIGHT: f64 = 400.0;
const CONTAINER_WIDTH: f64 = 300.0;
const CONTAINER_HEIGHT: f64 = 200.0;
const NARROW_WIDTH: f64 = 500.0;
const WIDE_WIDTH: f64 = 520.0;
const SHORT_HEIGHT: f64 = 300.0;

use style_engine::cascade::BoxSize;
use style_engine::environment::Environment;
use style_engine::stylesheet::parse_stylesheet;
use style_engine::values::units::{FontMeasures, Fonts};

use crate::support::light;
use crate::support::wire_of;
use crate::support::Dom;
use crate::support::Styling;

const ROOT: u32 = 1;

fn surface(width: f64, height: f64) -> Environment {
    Environment {
        width,
        height,
        ..light()
    }
}

#[test]
fn font_units_read_the_element_and_the_root_and_absolute_units_are_fixed() {
    let css = ".root { font-size: 20px }
        .item { font-size: 1.5em; padding: 1em 1rem 1in 12pt; gap: 2ch; margin: calc(1em + 2px) }";
    let mut dom = Dom::default();
    let root = dom.classed("panel", "root", None);
    let item = dom.classed("label", "item", Some(root));
    let root_style = Styling::from_css(css).compute(&dom, root);
    let mut below = Styling::from_css(css);
    below.parent = Some(&root_style.style);
    let wire = wire_of(&below.compute(&dom, item));
    // `font-size: 1.5em` reads the parent's 20px; every other `em` the element's own 30px.
    assert_eq!(wire["fontSize"], 30);
    assert_eq!(wire["paddingTop"], 30);
    assert_eq!(wire["paddingRight"], 20);
    assert_eq!(wire["paddingBottom"], 96);
    assert_eq!(wire["paddingLeft"], 16);
    assert_eq!(wire["rowGap"], 30);
    assert_eq!(wire["marginTop"], 32);
}

#[test]
fn viewport_units_read_the_surface_and_container_units_the_nearest_container() {
    let css = ".outer { container-type: size }
        .item { width: 50vw; height: 10vmin; padding: 10cqw 10cqh 5svh 5dvw }";
    let mut dom = Dom::default();
    let outer = dom.classed("panel", "outer", None);
    let item = dom.classed("label", "item", Some(outer));
    let sizes = HashMap::from([(
        ROOT,
        BoxSize {
            width: CONTAINER_WIDTH,
            height: CONTAINER_HEIGHT,
        },
    )]);
    let mut at_top = Styling::from_css(css);
    at_top.container_id = ROOT;
    at_top.sizes.clone_from(&sizes);
    at_top.environment = surface(SCREEN_WIDTH, SCREEN_HEIGHT);
    let outer_style = at_top.compute(&dom, outer);
    let mut below = Styling::from_css(css);
    below.sizes = sizes;
    below.environment = surface(SCREEN_WIDTH, SCREEN_HEIGHT);
    below.parent = Some(&outer_style.style);
    let wire = wire_of(&below.compute(&dom, item));
    assert_eq!(wire["width"], 400);
    assert_eq!(wire["height"], 40);
    assert_eq!(wire["paddingTop"], 30);
    assert_eq!(wire["paddingRight"], 20);
    assert_eq!(wire["paddingBottom"], 20);
    assert_eq!(wire["paddingLeft"], 40);
}

#[test]
fn supports_keeps_what_the_engine_applies_and_drops_the_rest_quietly() {
    let sheet = parse_stylesheet(
        "@supports (gap: 1em) { .a { gap: 1px } }
        @supports (mask-type: alpha) { .b { gap: 2px } }
        @supports not (mask-type: alpha) { .c { gap: 3px } }
        .d { @supports selector(.x > .y) { gap: 4px } }",
        "s.css",
        None,
    );
    let kept: Vec<&str> = sheet
        .rules
        .iter()
        .map(|rule| rule.selector_text.as_str())
        .collect();
    assert_eq!(kept, [".a", ".c", ".d"]);
    assert!(sheet.problems.is_empty(), "{:?}", sheet.problems);
}

#[test]
fn media_queries_read_absolute_and_font_lengths() {
    let css = ".a { gap: 1px } @media (min-width: 40em) { .a { gap: 2px } }";
    let mut dom = Dom::default();
    let item = dom.classed("label", "a", None);
    let mut narrow = Styling::from_css(css);
    narrow.environment = surface(NARROW_WIDTH, SHORT_HEIGHT);
    assert_eq!(wire_of(&narrow.compute(&dom, item))["rowGap"], 1);
    let mut wide = Styling::from_css(css);
    wide.environment = surface(WIDE_WIDTH, SHORT_HEIGHT);
    assert_eq!(wire_of(&wide.compute(&dom, item))["rowGap"], 2);
}

const SMALL_LETTER: f64 = 0.6;
const NARROW_DIGIT: f64 = 0.7;
const WIDE_DIGIT: f64 = 0.9;

#[test]
fn letters_and_lines_are_as_large_as_the_font_the_host_measured() {
    let measures = |zero_width: f64| FontMeasures {
        ex_height: SMALL_LETTER,
        zero_width,
        ..FontMeasures::default()
    };
    let fonts = HashMap::from([
        (String::new(), measures(NARROW_DIGIT)),
        ("Monospaced".to_owned(), measures(WIDE_DIGIT)),
    ]);
    let mut dom = Dom::default();
    let item = dom.classed("label", "item", None);
    let shown = |css: &str| {
        let mut styling = Styling::from_css(css);
        styling.environment.fonts = Arc::new(Fonts::new(fonts.clone()));
        wire_of(&styling.compute(&dom, item))
    };
    let wire = shown(".item { font-size: 10px; width: 10ch; gap: 10ex 10cap }");
    assert_eq!(wire["width"], 70);
    assert_eq!(wire["rowGap"], 60);
    assert_eq!(wire["columnGap"], 70);
    let wire = shown(".item { width: 10ch; font: 10px monospace }");
    assert_eq!(wire["width"], 90);
}

#[test]
fn lh_is_the_height_of_a_line() {
    let css = ".root { font-size: 10px; line-height: 2; padding: 1rem }
        .item { padding: 1lh 1rlh; line-height: 3px }
        .taller { line-height: 2lh; padding-top: 1lh }";
    let mut dom = Dom::default();
    let root = dom.classed("panel", "root", None);
    let item = dom.classed("label", "item", Some(root));
    let taller = dom.classed("label", "taller", Some(root));
    let above = Styling::from_css(css).compute(&dom, root);
    assert_eq!(wire_of(&above)["paddingTop"], 10);
    let mut below = Styling::from_css(css);
    below.parent = Some(&above.style);
    let wire = wire_of(&below.compute(&dom, item));
    assert_eq!(wire["paddingTop"], 3);
    assert_eq!(wire["paddingRight"], 20);
    let wire = wire_of(&below.compute(&dom, taller));
    assert_eq!(wire["lineHeight"], 40);
    assert_eq!(wire["paddingTop"], 40);
}
