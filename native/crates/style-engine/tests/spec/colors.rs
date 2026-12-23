//! Every way to write a color, and the colors that depend on the element and on the theme.

use std::collections::HashMap;
use std::sync::Arc;

use serde_json::json;
use style_engine::environment::Environment;
use style_engine::values::parse_color;
use style_engine::values::SystemColors;

use crate::support::dark;
use crate::support::light;
use crate::support::styled;
use crate::support::wire_of;
use crate::support::Dom;
use crate::support::Styling;

#[track_caller]
fn all_are(cases: &[(&str, &str)]) {
    for (written, expected) in cases {
        assert_eq!(
            parse_color(written).as_deref(),
            Some(*expected),
            "{written}"
        );
    }
}

#[test]
fn the_color_functions_take_numbers_percentages_angles_and_none() {
    all_are(&[
        ("rgb(127.5, 0, 0)", "#800000"),
        ("rgb(50% 0 255)", "#8000ff"),
        ("rgb(255 0 0 / 50%)", "#ff000080"),
        ("rgba(0,0,0,.5)", "#00000080"),
        ("rgb(calc(255 / 2) 0 0)", "#800000"),
        ("hsl(120deg 100% 25%)", "#008000"),
        ("hsl(0.5turn 100 50)", "#00ffff"),
        ("hsla(0, 100%, 50%, 0.5)", "#ff000080"),
        ("hsl(none none 50%)", "#808080"),
        ("hwb(0 0% 0%)", "#ff0000"),
        ("lab(100% 0 0)", "#ffffff"),
        ("lch(54.29 106.84 40.85)", "#ff0000"),
        ("oklab(none 0 0)", "#000000"),
        ("oklch(62.8% 0.2577 29.23)", "#ff0000"),
        ("#abc", "#aabbcc"),
        ("#ABCD", "#aabbccdd"),
        ("RebeccaPurple", "#663399"),
        ("transparent", "#00000000"),
    ]);
}

#[test]
fn color_reads_every_space() {
    all_are(&[
        ("color(srgb 1 50% 0)", "#ff8000"),
        ("color(srgb-linear 0.5 0.5 0.5)", "#bcbcbc"),
        ("color(display-p3 0 1 0)", "#00ff00"),
        ("color(display-p3-linear 1 1 1)", "#ffffff"),
        ("color(a98-rgb 1 1 1)", "#ffffff"),
        ("color(prophoto-rgb 1 1 1)", "#ffffff"),
        ("color(rec2020 1 1 1)", "#ffffff"),
        ("color(xyz 0.95046 1 1.08906)", "#ffffff"),
        ("color(xyz-d50 0.9643 1 0.8251)", "#ffffff"),
        ("color(from teal xyz-d65 x y z)", "#008080"),
        ("color(from teal rec2020 r g b)", "#008080"),
        ("color(from teal prophoto-rgb r g b)", "#008080"),
        ("color(from teal a98-rgb r g b)", "#008080"),
        ("color(from red display-p3 r g b)", "#ff0000"),
    ]);
}

#[test]
fn color_mix_takes_any_number_of_colors_in_any_space() {
    all_are(&[
        ("color-mix(in srgb, red, blue)", "#800080"),
        ("color-mix(red, blue)", "#8c53a2"),
        ("color-mix(in srgb, red 25%, transparent)", "#ff000040"),
        ("color-mix(in srgb, red, lime, blue)", "#555555"),
        ("color-mix(in srgb, red 20%, blue 20%)", "#80008066"),
        ("color-mix(in srgb, 25% white, black)", "#404040"),
        ("color-mix(in hsl, red, blue)", "#ff00ff"),
        ("color-mix(in hsl longer hue, red, blue)", "#00ff00"),
        ("color-mix(in hsl increasing hue, blue, red)", "#ff00ff"),
        ("color-mix(in hsl decreasing hue, blue, red)", "#00ff00"),
        // A gray has no hue, so it takes the other's.
        ("color-mix(in hsl, white, red)", "#df9f9f"),
        ("color-mix(in display-p3, red, red)", "#ff0000"),
        (
            "color-mix(in srgb, color-mix(in srgb, red, blue), black)",
            "#400040",
        ),
    ]);
}

#[test]
fn a_color_made_from_another() {
    all_are(&[
        ("rgb(from rgb(0 0 0 / 0.5) r g b)", "#00000080"),
        ("rgb(from color-mix(in srgb, red, blue) r g 0)", "#800000"),
        ("hsl(from teal calc(h + 180) s l)", "#800000"),
        ("hwb(from red h w b)", "#ff0000"),
        ("lab(from red l a b)", "#ff0000"),
        ("lch(from red l c h)", "#ff0000"),
        ("oklab(from red l a b)", "#ff0000"),
        ("rgb(from red r g b / calc(alpha / 2))", "#ff000080"),
        ("alpha(from red / 25%)", "#ff000040"),
        (
            "alpha(from rgb(0 0 0 / 0.8) / calc(alpha * 0.5))",
            "#00000066",
        ),
        ("contrast-color(#777)", "#000000"),
        ("contrast-color(navy)", "#ffffff"),
    ]);
}

#[test]
fn what_is_no_color_is_refused() {
    for written in [
        "rgb(1 2)",
        "rgb(1 2 3 4 5)",
        "rgb(a b c)",
        "hsl(1px 2 3)",
        "color(nope 1 1 1)",
        "color-mix(in srgb longer hue, red, blue)",
        "color-mix(in srgb, red 120%, blue)",
        "lab(1 2 3",
        "red blue",
        "#12345",
        "",
    ] {
        assert_eq!(parse_color(written), None, "{written}");
    }
}

#[test]
fn currentcolor_is_the_text_color_wherever_it_is_set() {
    let mut dom = Dom::default();
    let outer = dom.classed("panel", "outer", None);
    let inner = dom.classed("panel", "inner", Some(outer));
    let css = ".outer { color: red }
        .inner { background-color: currentColor; color: blue }
        .inner { border-color: color-mix(in srgb, currentcolor 50%, transparent) }";
    let above = Styling::from_css(css).compute(&dom, outer);
    let mut below = Styling::from_css(css);
    below.parent = Some(&above.style);
    let wire = wire_of(&below.compute(&dom, inner));
    assert_eq!(wire["color"], "#0000ff");
    assert_eq!(wire["backgroundColor"], "#0000ff");
    assert_eq!(wire["borderColor"], "#0000ff80");
    // In `color` itself it is the parent's.
    let css =
        ".outer { color: red } .inner { color: currentcolor; background-color: currentcolor }";
    let mut below = Styling::from_css(css);
    below.parent = Some(&above.style);
    let wire = wire_of(&below.compute(&dom, inner));
    assert_eq!(wire["color"], "#ff0000");
    assert_eq!(wire["backgroundColor"], "#ff0000");
}

#[test]
fn system_colors_are_those_the_host_reports() {
    let mut dom = Dom::default();
    let panel = dom.add("panel", &json!({}), None);
    let css = "panel { background-color: Canvas; color: windowText }";
    let shown = |environment: Environment| {
        let mut styling = Styling::from_css(css);
        styling.environment = environment;
        wire_of(&styling.compute(&dom, panel))
    };
    assert_eq!(shown(light())["backgroundColor"], "#f7f8fa");
    assert_eq!(shown(dark())["backgroundColor"], "#2b2d30");
    let reported = HashMap::from([("canvas".to_owned(), "#010203".to_owned())]);
    let environment = Environment {
        system_colors: Arc::new(SystemColors::new(reported)),
        ..light()
    };
    assert_eq!(shown(environment)["backgroundColor"], "#010203");
}

#[test]
fn currentcolor_of_an_uncolored_component_is_what_the_theme_paints_its_text_with() {
    let mut dom = Dom::default();
    let link = dom.add("link", &json!({}), None);
    let wire = styled("link { border-color: currentcolor }", &dom, link);
    assert_eq!(wire["borderColor"], "#315fbd");
}

#[test]
fn currentcolor_in_a_step_is_the_color_of_the_element() {
    let mut dom = Dom::default();
    let panel = dom.add("panel", &json!({}), None);
    let css = "@keyframes glow { to { background-color: currentcolor } }
        panel { color: #112233; background-color: white; animation: glow 1s }";
    let wire = styled(css, &dom, panel);
    assert_eq!(wire["keyframes"]["100"]["backgroundColor"], "#112233");
}

#[test]
fn a_name_an_author_chose_is_no_system_color() {
    let mut dom = Dom::default();
    let panel = dom.add("panel", &json!({}), None);
    let css = "@keyframes mark { from { opacity: 0 } to { opacity: 1 } }
        panel { animation: mark 1s; font-family: Canvas }";
    let wire = styled(css, &dom, panel);
    assert_eq!(wire["fontFamily"], "Canvas");
    assert!(wire.get("keyframes").is_some(), "{wire}");
    let label = dom.add("label", &json!({}), None);
    let wire = styled("label::before { content: counter(mark) }", &dom, label);
    assert!(!wire.to_string().contains('#'), "{wire}");
}
