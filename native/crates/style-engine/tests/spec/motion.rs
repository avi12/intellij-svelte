//! Percent sizes, `align-self`, transitions, animations and `@keyframes`.

use serde_json::json;
use serde_json::Value;
use style_engine::stylesheet::parse_stylesheet;
use style_engine::values::explain_declaration;

use crate::support::contains;
use crate::support::refused;
use crate::support::styled;
use crate::support::translated;
use crate::support::wire_of;
use crate::support::Dom;
use crate::support::Styling;

const FULL: f64 = 100.0;
const FOUR_SIDES: usize = 4;

fn boxed(css: &str) -> (Value, Vec<String>) {
    let mut dom = Dom::default();
    let panel = dom.classed("panel", "box", None);
    let result = Styling::from_css(css).compute(&dom, panel);
    (wire_of(&result), result.problems)
}

#[test]
fn a_width_takes_a_percent_which_clears_the_px_key_and_the_other_way_round() {
    assert_eq!(
        translated("width", "50%"),
        json!({"width": null, "widthPercent": 50})
    );
    assert_eq!(
        translated("min-width", "12.5%"),
        json!({"minWidth": null, "minWidthPercent": 12.5})
    );
    assert_eq!(
        translated("max-width", "100%"),
        json!({"maxWidth": null, "maxWidthPercent": 100})
    );
    assert_eq!(
        translated("width", "40px"),
        json!({"width": 40, "widthPercent": null})
    );
    assert_eq!(
        translated("width", "auto"),
        json!({"width": null, "widthPercent": null})
    );
    assert_eq!(translated("height", "40px"), json!({"height": 40}));
    contains(&refused("height", "50%"), "not a length in px");
}

#[test]
fn a_later_width_in_px_wins_over_an_earlier_percent() {
    let (wire, _) = boxed(".box { width: 50% } .box { width: 30px }");
    assert_eq!(wire, json!({"width": 30}));
}

#[test]
fn align_self_takes_the_alignments_flex_aliases_and_auto() {
    assert_eq!(
        translated("align-self", "center"),
        json!({"alignSelf": "center"})
    );
    assert_eq!(
        translated("align-self", "flex-end"),
        json!({"alignSelf": "end"})
    );
    assert_eq!(translated("align-self", "auto"), json!({"alignSelf": null}));
    contains(&refused("align-self", "baseline"), "not supported");
}

#[test]
fn transition_lists_a_property_a_time_an_easing_and_a_delay_and_expands_shorthands() {
    assert_eq!(
        translated("transition", "height 180ms ease-out"),
        json!({"transitions": ["height 180 0 0 0.58 1 0"]})
    );
    assert_eq!(
        translated("transition", "width 0.2s linear 50ms, background-color 1s"),
        json!({"transitions": ["width 200 0 0 1 1 50", "backgroundColor 1000 0.25 0.1 0.25 1 0"]})
    );
    let margin = translated("transition", "margin 100ms");
    assert_eq!(margin["transitions"].as_array().unwrap().len(), FOUR_SIDES);
    assert_eq!(
        translated("transition", "all 100ms"),
        json!({"transitions": ["all 100 0.25 0.1 0.25 1 0"]})
    );
    assert_eq!(
        translated("transition", "none"),
        json!({"transitions": null})
    );
    contains(&refused("transition", "outline 1s"), "cannot move");
    contains(&refused("transition", "height"), "a property and a time");
}

#[test]
fn animation_reads_its_words_in_any_order_and_the_longhands_set_one_key_each() {
    assert_eq!(
        translated(
            "animation",
            "pulse 1.2s ease-in-out 100ms infinite alternate both"
        ),
        json!({
            "animationName": "pulse",
            "animationDuration": 1200,
            "animationDelay": 100,
            "animationEasing": ["0.42", "0", "0.58", "1"],
            "animationIterations": "infinite",
            "animationDirection": "alternate",
            "animationFill": "both"
        })
    );
    contains(&refused("animation", "a 1s, b 2s"), "only one animation");
    contains(&refused("animation", "1s"), "needs a @keyframes name");
    assert_eq!(
        translated("animation", "none").get("animationName"),
        Some(&Value::Null)
    );
    assert_eq!(
        translated("animation-duration", "2s"),
        json!({"animationDuration": 2000})
    );
    assert_eq!(
        translated("animation-iteration-count", "3"),
        json!({"animationIterations": "3"})
    );
    assert_eq!(
        translated("animation-fill-mode", "forwards"),
        json!({"animationFill": "forwards"})
    );
    let sideways = explain_declaration("animation-direction", "sideways").unwrap();
    contains(&sideways, "not normal");
}

#[test]
fn keyframes_reach_the_element_that_names_them_with_the_steps_as_style_keys() {
    let (wire, problems) = boxed(
        "@keyframes grow { from { width: 10px; height: 4px } 50%, 60% { width: 30px } to { width: 20px; background-color: #ff0000 } }
        .box { animation: grow 1s linear infinite }",
    );
    assert!(problems.is_empty(), "{problems:?}");
    assert_eq!(wire["animationName"], Value::Null);
    assert_eq!(wire["animationDuration"], 1000);
    assert_eq!(
        wire["keyframes"],
        json!({
            "0": {"width": 10, "height": 4},
            "50": {"width": 30},
            "60": {"width": 30},
            "100": {"width": 20, "backgroundColor": "#ff0000"}
        })
    );
}

#[test]
fn a_keyframe_that_cannot_move_and_an_animation_naming_no_rule_are_reported() {
    let (wire, problems) =
        boxed("@keyframes k { from { display: none; width: 1px } } .box { animation: k 1s }");
    contains(
        &problems.join(","),
        "@keyframes k { display: none } cannot move",
    );
    assert_eq!(wire["keyframes"], json!({"0": {"width": 1}}));
    let (missing, problems) = boxed(".box { animation: missing 1s }");
    contains(&problems.join(","), "names no @keyframes rule");
    assert_eq!(missing.get("keyframes"), None);
    assert_eq!(missing.get("animationDuration"), None);
}

#[test]
fn the_parser_keeps_the_last_keyframes_of_a_name_and_names_a_bad_step() {
    let css = "@keyframes a { from { color: red } } @keyframes a { to { color: blue } oops { color: red } }";
    let sheet = parse_stylesheet(css, "k.css", None);
    let offsets: Vec<f64> = sheet.keyframes["a"]
        .iter()
        .map(|frame| frame.offset)
        .collect();
    assert_eq!(offsets, [FULL]);
    contains(
        &sheet.problems.join(","),
        "\"oops\" in @keyframes a is not from, to or a percentage",
    );
}

#[test]
fn starting_style_rules_apply_only_to_the_starting_style() {
    let css = ".a { opacity: 1; transition: opacity 200ms; @starting-style { opacity: 0 } }
        @starting-style { .b { opacity: 0.5 } }";
    let mut dom = Dom::default();
    let first = dom.classed("panel", "a", None);
    let second = dom.classed("panel", "b", None);
    let nested = styled(css, &dom, first);
    assert_eq!(nested["opacity"], 1);
    assert_eq!(nested["startingStyle"]["opacity"], 0);
    let wrapped = styled(css, &dom, second);
    assert_eq!(wrapped.get("opacity"), None);
    assert_eq!(wrapped["startingStyle"]["opacity"], 0.5);
}

#[test]
fn transforms_filters_and_backgrounds_move() {
    let css = "@keyframes spin { from { transform: none; filter: blur(2px) } to { transform: rotate(360deg); filter: none; background-position: 100% 0 } }
        .a { animation: spin 1s; transition: transform 1s, filter 1s, background-position 1s, rotate 1s }";
    let mut dom = Dom::default();
    let first = dom.classed("panel", "a", None);
    let result = Styling::from_css(css).compute(&dom, first);
    assert!(result.problems.is_empty(), "{:?}", result.problems);
    let wire = wire_of(&result);
    assert_eq!(wire["keyframes"]["0"]["transform"], json!([]));
    assert_eq!(wire["keyframes"]["100"]["filter"], json!([]));
}
