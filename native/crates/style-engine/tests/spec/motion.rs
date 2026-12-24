//! Percent sizes, `align-self`, transitions, animations and `@keyframes`.

use serde_json::json;
use serde_json::Value;
use style_engine::environment::Reduction;
use style_engine::stylesheet::parse_stylesheet;
use style_engine::stylesheet::stylesheet_problems;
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
    assert_eq!(translated("height", "50%"), json!({"height": "50%"}));
}

#[test]
fn a_later_width_in_px_wins_over_an_earlier_percent() {
    let (wire, _) = boxed(".box { width: 50% } .box { width: 30px }");
    assert_eq!(wire, json!({"width": 30}));
}

#[test]
fn align_self_takes_the_alignments_and_auto() {
    assert_eq!(
        translated("align-self", "center"),
        json!({"alignSelf": "center"})
    );
    assert_eq!(
        translated("align-self", "flex-end"),
        json!({"alignSelf": "flex-end"})
    );
    assert_eq!(translated("align-self", "auto"), json!({"alignSelf": null}));
    contains(&refused("align-self", "space-around"), "not supported");
}

#[test]
fn transition_moves_every_key_of_a_property_and_its_longhands_replace_a_part_of_it() {
    let lines = |css: &str| boxed(&format!(".box {{ {css} }}")).0["transitions"].clone();
    assert_eq!(
        lines("transition: height 180ms ease-out"),
        json!(["height 180 0 0 0.58 1 0"])
    );
    assert_eq!(
        lines("transition: width 0.2s linear 50ms, background-color 1s"),
        json!([
            "width 200 0 0 1 1 50",
            "backgroundColor 1000 0.25 0.1 0.25 1 0"
        ])
    );
    let margin = lines("transition: margin 100ms");
    assert_eq!(margin.as_array().unwrap().len(), FOUR_SIDES);
    assert_eq!(
        lines(
            "transition: all 100ms; transition-duration: 1s; transition-behavior: allow-discrete"
        ),
        json!(["all 1000 0.25 0.1 0.25 1 0 allow-discrete"])
    );
    assert_eq!(
        lines("transition-property: opacity, color; transition-duration: 1s; transition-delay: 0s, -20ms; transition-timing-function: steps(2, start)"),
        json!([
            "opacity 1000 steps 2 jump-start 0",
            "color 1000 steps 2 jump-start -20"
        ])
    );
    assert_eq!(
        lines("transition-duration: 1s"),
        json!(["all 1000 0.25 0.1 0.25 1 0"])
    );
    for still in [
        "transition: none",
        "transition: opacity",
        "transition: all 1s; transition-property: none",
    ] {
        assert_eq!(lines(still), Value::Null, "{still}");
    }
}

#[test]
fn a_transition_names_what_it_cannot_read() {
    contains(
        &refused("transition", "widht 1s"),
        "\"widht\" is not supported",
    );
    contains(
        &refused("transition", "width 1s 2s 3s"),
        "a duration and then a delay",
    );
    contains(
        &refused("transition", "width -1s"),
        "a duration and then a delay",
    );
    contains(&refused("transition-duration", "-1s"), "zero or more");
    contains(
        &refused("transition-timing-function", "eas"),
        "an easing function",
    );
}

#[test]
fn animation_reads_its_words_in_any_order_and_the_longhands_set_one_key_each() {
    assert_eq!(
        translated(
            "animation",
            "fadeIn 1.2s ease-in-out 100ms infinite alternate both"
        ),
        json!({
            "animationName": "fadeIn",
            "animationDuration": 1200,
            "animationDelay": 100,
            "animationEasing": ["0.42", "0", "0.58", "1"],
            "animationIterations": "infinite",
            "animationDirection": "alternate",
            "animationFill": "both"
        })
    );
    contains(&refused("animation", "spin 1x"), "\"1x\" is not a name");
    assert_eq!(
        translated("animation", "none").get("animationName"),
        Some(&Value::Null)
    );
    assert_eq!(
        translated("animation-duration", "2s, auto"),
        json!({"animationDuration": [2000, "auto"]})
    );
    assert_eq!(
        translated("animation-iteration-count", "3"),
        json!({"animationIterations": "3"})
    );
    assert_eq!(
        translated("animation-play-state", "paused"),
        json!({"animationPlayState": "paused"})
    );
    let sideways = explain_declaration("animation-direction", "sideways").unwrap();
    contains(&sideways, "not normal");
}

#[test]
fn a_list_of_animations_keeps_each_one_beside_its_own_keyframes() {
    let (wire, problems) = boxed(
        "@keyframes a { to { width: 1px } } @keyframes c { to { height: 2px } }
        .box { animation: a 1s linear, missing 2s, c 3s paused; animation-composition: add, replace, accumulate }",
    );
    contains(&problems.join(","), "missing names no @keyframes rule");
    assert_eq!(wire["animationNames"], json!(["a", "c"]));
    assert_eq!(wire["animationDuration"], json!([1000, 3000]));
    assert_eq!(wire["animationPlayState"], json!(["running", "paused"]));
    assert_eq!(wire["animationComposition"], json!(["add", "accumulate"]));
    assert_eq!(
        wire["keyframes"],
        json!([{"100": {"width": 1}}, {"100": {"height": 2}}])
    );
}

#[test]
fn animation_puts_back_what_it_does_not_name() {
    let (wire, _) = boxed(
        "@keyframes a { to { width: 1px } }
        .box { animation-timeline: scroll(); animation-composition: add; animation-play-state: paused; animation: a 1s }",
    );
    for key in [
        "animationTimeline",
        "animationComposition",
        "animationPlayState",
    ] {
        assert_eq!(wire.get(key), None, "{key}");
    }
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
    let (wire, problems) = boxed(
        "@keyframes k { from { container-type: size; width: 1px } } .box { animation: k 1s }",
    );
    contains(
        &problems.join(","),
        "@keyframes k { container-type: size } cannot move",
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

#[test]
fn a_keyframe_holds_its_own_easing_and_words_and_leaves_important_out() {
    let (wire, problems) = boxed(
        "@keyframes k {
            from { display: none; animation-timing-function: step-end; width: auto; height: 1px !important }
            to { display: flex; opacity: initial }
        }
        .box { animation: k 1s; opacity: 0.2 !important; width: 5px }",
    );
    assert!(problems.is_empty(), "{problems:?}");
    assert_eq!(
        wire["keyframes"],
        json!({
            "0": {"display": "none", "animationEasing": ["steps", "1", "jump-end"], "width": null},
            "100": {"display": "flex"}
        })
    );
}

#[test]
fn a_registered_custom_property_moves_what_reads_it() {
    let (wire, problems) = boxed(
        "@property --size { syntax: '<length>'; inherits: true; initial-value: 10px }
        @keyframes k { to { --size: 30px } }
        .box { width: calc(var(--size) * 2); height: 4px; animation: k 1s; transition: --size 1s }",
    );
    assert!(problems.is_empty(), "{problems:?}");
    assert_eq!(wire["width"], 20);
    assert_eq!(
        wire["keyframes"],
        json!({"0": {"width": 20}, "100": {"width": 60}})
    );
    assert_eq!(wire["transitions"], json!(["width 1000 0.25 0.1 0.25 1 0"]));
}

#[test]
fn a_hue_goes_round_the_circle_and_an_untyped_custom_property_changes_half_way() {
    let (wire, _) = boxed(
        "@property --hue { syntax: '<number>'; inherits: true; initial-value: 0 }
        @keyframes k { to { --hue: 360; --wide: 50px } }
        .box { --wide: 10px; color: hsl(var(--hue) 100% 50%); width: var(--wide); animation: k 1s }",
    );
    let start = &wire["keyframes"]["0"];
    assert_eq!(start["color"], "#ff0000");
    let hues = start["paths"]["color"].as_array().unwrap();
    assert_eq!(hues[3], json!([0.5, "#00ffff"]));
    assert_eq!(start["paths"]["width"], json!([[0.5, 10], [0.5, 50]]));
}

#[test]
fn a_transition_of_a_hue_goes_round_the_circle_from_the_one_it_was() {
    let css = "@property --hue { syntax: '<number>'; inherits: true; initial-value: 0 }
        .box { color: hsl(var(--hue) 100% 50%); width: calc(var(--hue) * 1px); transition: --hue 1s }
        .on { --hue: 120 }";
    let mut dom = Dom::default();
    let off = dom.classed("panel", "box", None);
    let on = dom.classed("panel", "box on", None);
    let mut styling = Styling::from_css(css);
    let before = styling.compute(&dom, off);
    assert_eq!(wire_of(&before).get("transitionPaths"), None);
    styling.before = Some(&before.style);
    let after = wire_of(&styling.compute(&dom, on));
    assert_eq!(
        after["transitionPaths"]["color"][3],
        json!([0.5, "#ffff00"])
    );
    assert_eq!(after["transitionPaths"].get("width"), None);
    assert_eq!(
        wire_of(&styling.compute(&dom, off)).get("transitionPaths"),
        None
    );
}

#[test]
fn a_child_goes_with_what_it_takes_from_a_moving_parent() {
    let css = "@property --size { syntax: '<length>'; inherits: true; initial-value: 10px }
        @keyframes k { to { --size: 30px; color: #0000ff; width: 1px } }
        .box { color: #ff0000; animation: k 1s; transition: color 200ms }
        .reads { width: var(--size) }
        .own { color: #00ff00 }";
    let mut dom = Dom::default();
    let panel = dom.classed("panel", "box", None);
    let reads = dom.classed("label", "reads", Some(panel));
    let own = dom.classed("label", "own", Some(panel));
    let mut styling = Styling::from_css(css);
    let parent = styling.compute(&dom, panel);
    styling.parent = Some(&parent.style);
    let child = wire_of(&styling.compute(&dom, reads));
    assert_eq!(child["animationDuration"], 1000);
    assert_eq!(
        child["keyframes"],
        json!({
            "0": {"width": 10},
            "100": {"width": 30, "color": "#0000ff"}
        })
    );
    assert_eq!(child["transitions"], json!(["color 200 0.25 0.1 0.25 1 0"]));
    let still = wire_of(&styling.compute(&dom, own));
    assert_eq!(still.get("keyframes"), None);
    assert_eq!(still.get("transitions"), None);
}

#[test]
fn colors_written_outside_srgb_are_named_where_something_moves() {
    let (wire, _) = boxed(
        "@keyframes k { to { background-color: oklch(0.7 0.1 200) } }
        .box { --ink: lab(50 0 0); color: var(--ink); background-color: red; animation: k 1s }",
    );
    assert_eq!(wire["oklabColors"], json!(["color"]));
    assert_eq!(
        wire["keyframes"]["100"]["oklabColors"],
        json!(["backgroundColor"])
    );
}

#[test]
fn a_timeline_is_a_scroller_an_element_in_view_or_a_name() {
    assert_eq!(
        translated(
            "animation-timeline",
            "scroll(), scroll(root x), --list, view(inline 10px 20%), none"
        ),
        json!({"animationTimeline": [
            {"kind": "scroll", "scroller": "nearest", "axis": "block"},
            {"kind": "scroll", "scroller": "root", "axis": "x"},
            {"kind": "named", "name": "--list"},
            {"kind": "view", "axis": "inline", "inset": {"start": 10, "end": "20%"}},
            "none"
        ]})
    );
    contains(&refused("animation-timeline", "scroll(up)"), "is not auto");
    assert_eq!(
        translated("scroll-timeline", "--List y"),
        json!({"scrollTimelineName": "--List", "scrollTimelineAxis": "y"})
    );
    assert_eq!(
        translated("view-timeline", "--card 10%"),
        json!({
            "viewTimelineName": "--card",
            "viewTimelineAxis": "block",
            "viewTimelineInset": {"start": "10%", "end": "10%"}
        })
    );
    assert_eq!(
        translated("timeline-scope", "all"),
        json!({"timelineScope": "all"})
    );
    assert_eq!(
        translated("timeline-scope", "none"),
        json!({"timelineScope": null})
    );
}

#[test]
fn a_range_has_two_ends_and_a_named_one_ends_where_it_does() {
    assert_eq!(
        translated("animation-range", "entry 10% exit, contain, 20px"),
        json!({
            "animationRangeStart": [{"range": "entry", "at": "10%"}, {"range": "contain"}, {"at": 20}],
            "animationRangeEnd": [{"range": "exit"}, {"range": "contain", "at": "100%"}, "normal"]
        })
    );
    contains(
        &refused("animation-range", "enter 10%"),
        "a part of the timeline",
    );
    let (wire, problems) = boxed(
        "@keyframes k { entry 0% { opacity: 0 } exit 100% { opacity: 0 } }
        .box { animation: k linear; animation-timeline: view() }",
    );
    assert!(problems.is_empty(), "{problems:?}");
    assert_eq!(
        wire["keyframes"],
        json!({"entry 0": {"opacity": 0}, "exit 100": {"opacity": 0}})
    );
}

#[test]
fn a_trigger_watches_a_timeline_and_an_animation_says_what_it_does() {
    assert_eq!(
        translated(
            "timeline-trigger",
            "--show view() entry 100% exit 0% / cover"
        ),
        json!({
            "timelineTriggerName": "--show",
            "timelineTriggerSource": {"kind": "view", "axis": "block"},
            "timelineTriggerActivationRangeStart": {"range": "entry", "at": "100%"},
            "timelineTriggerActivationRangeEnd": {"range": "exit", "at": "0%"},
            "timelineTriggerActiveRangeStart": {"range": "cover"},
            "timelineTriggerActiveRangeEnd": {"range": "cover", "at": "100%"}
        })
    );
    assert_eq!(
        translated(
            "animation-trigger",
            "--show play-forwards play-backwards, none"
        ),
        json!({"animationTrigger": [
            {"triggers": [{"name": "--show", "actions": ["play-forwards", "play-backwards"]}]},
            null
        ]})
    );
    contains(&refused("animation-trigger", "--show"), "is not none");
    contains(&refused("animation-trigger", "--show dance"), "is not none");
}

#[test]
fn a_typo_in_a_keyframe_or_a_moved_property_is_an_error_and_the_impossible_a_warning() {
    let problems = |css: &str| {
        let found = stylesheet_problems(css, "a.css", None);
        (found.warnings.join(","), found.errors.join(","))
    };
    let (_, errors) = problems("@keyframes k { 0%, 50% { colr: red } }");
    contains(&errors, "@keyframes k { colr: red }");
    assert_eq!(errors.matches("colr: red").count(), 1);
    let (warnings, errors) =
        problems("button { transition: view-transition-name 1s; offset-path: url(#way) }");
    contains(&warnings, "document.startViewTransition()");
    contains(&warnings, "whose <path> url(#...)");
    assert_eq!(errors, "");
    assert_eq!(
        translated("will-change", "transform, scroll-position"),
        json!({})
    );
}

#[test]
fn a_part_moves_by_rules_of_its_own() {
    let (wire, problems) = boxed(
        "@property --wide { syntax: '<length>'; inherits: true; initial-value: 0px }
        @keyframes glow { to { color: #ffffff } }
        @keyframes spin { to { --wide: 30px } }
        .box { opacity: 0.5 }
        .box::before { content: 'a'; color: #000000; transition: color 1s linear, all 2s; animation: glow 3s }
        .box::after { content: 'b'; width: var(--wide); animation: spin 4s }",
    );
    assert!(problems.is_empty(), "{problems:?}");
    assert_eq!(
        wire["transitions"],
        json!([
            "parts.before.color 1000 0 0 1 1 0",
            "parts.before.all 2000 0.25 0.1 0.25 1 0"
        ])
    );
    assert_eq!(wire["parts"]["before"].get("transitionDuration"), None);
    assert_eq!(wire["animationDuration"], json!([3000, 4000]));
    assert_eq!(
        wire["keyframes"][0],
        json!({"100": {"parts.before.color": "#ffffff"}})
    );
    assert_eq!(
        wire["keyframes"][1]["100"]["parts"]["after"]["width"],
        json!(30)
    );
}

#[test]
fn a_user_who_asks_for_less_motion_gets_none_where_the_stylesheet_says_so() {
    let css = "@keyframes k { to { width: 1px } }
        .box { animation: k 1s; transition: all 1s }
        @media (prefers-reduced-motion: reduce) { .box { animation: none; transition: none } }";
    let mut dom = Dom::default();
    let panel = dom.classed("panel", "box", None);
    let mut styling = Styling::from_css(css);
    assert!(wire_of(&styling.compute(&dom, panel))
        .get("keyframes")
        .is_some());
    styling.environment.motion = Reduction::Reduce;
    let still = wire_of(&styling.compute(&dom, panel));
    for key in ["keyframes", "transitions", "animationDuration"] {
        assert_eq!(still.get(key), None, "{key}");
    }
}
