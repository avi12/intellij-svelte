//! The pointer, the caret, scrolling and native marks: what each value sends to the host.

use crate::support::{contains, dark, refused, styled, translated, wire_of, Dom, Styling};
use serde_json::{json, Value};
use style_engine::stylesheet::stylesheet_problems;
use style_engine::values::property_of;

const PIXEL: &str = "data:image/png;base64,AAAA";

fn problems(css: &str) -> (Vec<String>, Vec<String>) {
    let found = stylesheet_problems(css, "a.css", None);
    (found.warnings, found.errors)
}

fn key(property: &str, value: &str, name: &str) -> Value {
    let written = translated(property, value);
    written.get(name).cloned().unwrap_or_default()
}

#[test]
fn every_cursor_keyword_reaches_the_host() {
    for name in [
        "none",
        "context-menu",
        "help",
        "cell",
        "vertical-text",
        "alias",
        "copy",
        "no-drop",
        "all-scroll",
        "col-resize",
        "row-resize",
        "nesw-resize",
        "nwse-resize",
        "zoom-in",
        "zoom-out",
    ] {
        assert_eq!(translated("cursor", name), json!({ "cursor": name }));
    }
}

#[test]
fn a_cursor_takes_pictures_with_the_point_that_clicks_and_a_keyword_to_fall_back_to() {
    let written = format!("url(\"{PIXEL}\") 4 -2, url({PIXEL}), Pointer");
    assert_eq!(
        translated("cursor", &written),
        json!({"cursor": [{"uri": PIXEL, "x": 4, "y": -2}, {"uri": PIXEL}, "pointer"]})
    );
    contains(
        &refused("cursor", &format!("url({PIXEL})")),
        "needs a keyword to fall back to",
    );
    contains(
        &refused("cursor", &format!("url({PIXEL}) 4, auto")),
        "as two numbers",
    );
    contains(
        &refused("cursor", "url(gone.png), auto"),
        "cannot be loaded",
    );
}

#[test]
fn colors_of_controls_take_auto_and_reach_what_is_inside() {
    assert_eq!(
        translated("accent-color", "auto"),
        json!({"accentColor": null})
    );
    assert_eq!(
        translated("caret-color", "Auto"),
        json!({"caretColor": null})
    );
    let mut dom = Dom::default();
    let panel = dom.classed("panel", "", None);
    let field = dom.classed("text-field", "", Some(panel));
    for name in ["accent-color", "caret-color", "scrollbar-color"] {
        assert!(property_of(name).unwrap().is_inherited, "{name}");
    }

    let css = "panel, text-field { caret-color: #ff0000; accent-color: #00ff00 }";
    assert_eq!(
        styled(css, &dom, field),
        json!({"caretColor": "#ff0000", "accentColor": "#00ff00"})
    );
}

#[test]
fn caret_reads_its_three_parts_in_any_order_and_resets_the_ones_left_out() {
    assert_eq!(
        translated("caret", "block red"),
        json!({"caretColor": "#ff0000", "caretAnimation": "auto", "caretShape": "block"})
    );
    assert_eq!(
        translated("caret", "manual"),
        json!({"caretColor": null, "caretAnimation": "manual", "caretShape": "auto"})
    );
    contains(&refused("caret", "round"), "is not a color, a caret-shape");
}

#[test]
fn pointer_events_let_through_or_not() {
    assert_eq!(
        key("pointer-events", "none", "pointerEvents"),
        json!("none")
    );
    for name in ["auto", "all", "visiblePainted", "fill", "bounding-box"] {
        assert_eq!(key("pointer-events", name, "pointerEvents"), json!("auto"));
    }

    contains(&refused("pointer-events", "off"), "auto, none");
}

#[test]
fn appearance_keeps_the_native_look_for_every_name_but_two() {
    assert_eq!(key("appearance", "none", "appearance"), json!("none"));
    assert_eq!(
        key("appearance", "base-select", "appearance"),
        json!("base-select")
    );
    assert_eq!(key("appearance", "textfield", "appearance"), json!(null));
    contains(&refused("appearance", "flat"), "auto, none, base-select");
}

#[test]
fn resize_reads_the_logical_directions() {
    assert_eq!(key("resize", "inline", "resize"), json!("horizontal"));
    assert_eq!(key("resize", "block", "resize"), json!("vertical"));
    assert_eq!(key("resize", "both", "resize"), json!("both"));
}

#[test]
fn color_scheme_forces_one_side_only_when_it_names_one() {
    let scheme = |value: &str| key("color-scheme", value, "colorScheme");
    assert_eq!(scheme("dark"), json!("dark"));
    assert_eq!(scheme("only light"), json!("light"));
    assert_eq!(scheme("light dark"), json!("normal"));
    assert_eq!(scheme("normal"), json!("normal"));
    assert_eq!(scheme("sepia dark"), json!("dark"));
    contains(&refused("color-scheme", "only"), "with \"only\" beside");
    contains(&refused("color-scheme", "normal dark"), "is not");
}

#[test]
fn tooltip_delays_are_times() {
    assert_eq!(
        translated("interest-delay", "0.5s 100ms"),
        json!({"interestDelayStart": 500, "interestDelayEnd": 100})
    );
    assert_eq!(
        translated("interest-delay", "2s"),
        json!({"interestDelayStart": 2000, "interestDelayEnd": 2000})
    );
    assert_eq!(
        translated("interest-delay-end", "normal"),
        json!({"interestDelayEnd": null})
    );
    contains(&refused("interest-delay-start", "-1s"), "a time such as");
}

#[test]
fn speak_as_takes_one_word_about_punctuation() {
    assert_eq!(
        key("speak-as", "digits no-punctuation", "speakAs"),
        json!(["digits", "no-punctuation"])
    );
    assert_eq!(key("speak-as", "normal", "speakAs"), json!(null));
    contains(
        &refused("speak-as", "literal-punctuation no-punctuation"),
        "is not supported",
    );
}

#[test]
fn a_touch_scrolls_only_the_ways_it_may() {
    let touch = |value: &str| key("touch-action", value, "touchAction");
    assert_eq!(touch("auto"), json!(null));
    assert_eq!(touch("manipulation"), json!(null));
    assert_eq!(touch("none"), json!([]));
    assert_eq!(touch("pinch-zoom"), json!([]));
    assert_eq!(touch("pan-y"), json!(["up", "down"]));
    assert_eq!(touch("pan-down pan-left"), json!(["left", "down"]));
    contains(&refused("touch-action", "pan-x pan-left"), "one each of");
    contains(&refused("touch-action", "none pan-x"), "one each of");
}

#[test]
fn scroll_bars_take_their_colors_and_keep_their_room() {
    assert_eq!(
        translated("scrollbar-color", "red #0000ff80"),
        json!({"scrollbarThumb": "#ff0000", "scrollbarTrack": "#0000ff80"})
    );
    contains(&refused("scrollbar-color", "red"), "<thumb color>");
    contains(&refused("scrollbar-color", "red blue 4px"), "<thumb color>");
    let gutter = |value: &str| key("scrollbar-gutter", value, "scrollbarGutter");
    assert_eq!(gutter("auto"), json!(null));
    assert_eq!(gutter("both-edges stable"), json!("stable both-edges"));
    contains(&refused("scrollbar-gutter", "both-edges"), "is not");
}

#[test]
fn overscroll_behavior_writes_across_and_down() {
    assert_eq!(
        translated("overscroll-behavior", "contain"),
        json!({"overscrollX": "contain", "overscrollY": "contain"})
    );
    assert_eq!(
        translated("overscroll-behavior", "auto none"),
        json!({"overscrollX": "auto", "overscrollY": "none"})
    );
    assert_eq!(
        translated("overscroll-behavior-block", "contain"),
        json!({"overscrollY": "contain"})
    );
    contains(&refused("overscroll-behavior-x", "auto none"), "one word");
}

#[test]
fn scroll_margin_and_padding_copy_the_sides_left_out() {
    assert_eq!(
        translated("scroll-margin", "1px -2px 3px"),
        json!({"scrollMarginTop": 1, "scrollMarginRight": -2, "scrollMarginBottom": 3, "scrollMarginLeft": -2})
    );
    assert_eq!(
        translated("scroll-margin-inline", "4px"),
        json!({"scrollMarginLeft": 4, "scrollMarginRight": 4})
    );
    assert_eq!(
        translated("scroll-padding-block", "auto 8px"),
        json!({"scrollPaddingTop": null, "scrollPaddingBottom": 8})
    );
    assert_eq!(
        translated("scroll-padding-top", "25%"),
        json!({"scrollPaddingTop": "25%"})
    );
    contains(&refused("scroll-padding", "-1px"), "from 0 up");
    contains(&refused("scroll-margin", "10%"), "is not a length in px");
}

#[test]
fn scroll_snapping_names_an_axis_and_an_edge() {
    let kind = |value: &str| key("scroll-snap-type", value, "scrollSnapType");
    assert_eq!(kind("none"), json!(null));
    assert_eq!(kind("block mandatory"), json!(["y", "mandatory"]));
    assert_eq!(kind("both"), json!(["both", "proximity"]));
    contains(&refused("scroll-snap-type", "mandatory"), "an axis");
    let align = |value: &str| key("scroll-snap-align", value, "scrollSnapAlign");
    assert_eq!(align("center"), json!(["center", "center"]));
    assert_eq!(align("start none"), json!(["start", "none"]));
    assert_eq!(align("none"), json!(null));
}

#[test]
fn what_a_screen_never_shows_is_taken_and_sends_nothing() {
    for (property, value) in [
        ("print-color-adjust", "exact"),
        ("color-adjust", "economy"),
        ("forced-color-adjust", "none"),
        ("dynamic-range-limit", "constrained"),
        (
            "dynamic-range-limit",
            "dynamic-range-limit-mix(standard 25%, no-limit 75%)",
        ),
    ] {
        assert_eq!(translated(property, value), json!({}), "{property}");
    }

    contains(&refused("dynamic-range-limit", "hdr"), "no-limit");
    contains(
        &refused("dynamic-range-limit", "dynamic-range-limit-mix(standard)"),
        "is not supported",
    );
}

#[test]
fn a_scroll_target_group_warns_and_never_fails_the_build() {
    let (warnings, errors) = problems("panel { scroll-target-group: auto }");
    assert_eq!(errors, Vec::<String>::new());
    contains(&warnings.concat(), "call scrollTo()");
}

#[test]
fn color_scheme_decides_light_dark_for_the_element_and_what_is_in_it() {
    let mut dom = Dom::default();
    let panel = dom.classed("panel", "night", None);
    let label = dom.classed("label", "", Some(panel));
    let css = ".night { color-scheme: dark; background-color: light-dark(#ffffff, #111111) } \
               label { color: light-dark(#000000, #eeeeee) }";
    let styling = Styling::from_css(css);
    let above = styling.compute(&dom, panel);
    assert_eq!(wire_of(&above)["backgroundColor"], "#111111");
    let inside = Styling {
        parent: Some(&above.style),
        ..Styling::from_css(css)
    };
    assert_eq!(wire_of(&inside.compute(&dom, label))["color"], "#eeeeee");

    let day = ".night { color-scheme: only light; background-color: light-dark(#ffffff, #111111) }";
    let mut forced = Styling::from_css(day);
    forced.environment = dark();
    assert_eq!(
        wire_of(&forced.compute(&dom, panel))["backgroundColor"],
        "#ffffff"
    );
}

#[test]
fn a_control_in_the_other_scheme_takes_its_colors_there_and_keeps_the_ones_it_has() {
    let mut dom = Dom::default();
    let button = dom.classed("button", "", None);
    let wire = styled(
        "button { color-scheme: dark; background-color: #ff0000 }",
        &dom,
        button,
    );
    assert_eq!(wire["backgroundColor"], "#ff0000");
    assert_eq!(wire["color"], "#dfe1e5");
    assert_eq!(wire["borderWidth"], 1);
    let same = styled("button { color-scheme: light }", &dom, button);
    assert_eq!(same, json!({"colorScheme": "light"}));
}

#[test]
fn a_control_warns_about_the_one_value_it_cannot_take() {
    let mut dom = Dom::default();
    let button = dom.classed("button", "", None);
    let slider = dom.classed("slider", "", None);
    let said = |css: &str, id: u32| Styling::from_css(css).compute(&dom, id).problems.concat();
    contains(
        &said("button { user-select: text }", button),
        "put it in a label",
    );
    assert_eq!(said("button { user-select: none }", button), "");
    contains(&said("slider { appearance: none }", slider), "accent-color");
    assert_eq!(said("slider { appearance: auto }", slider), "");
    contains(
        &said("button { resize: both }", button),
        "<button> does not read it (it applies to <panel>",
    );
}

#[test]
fn a_web_view_follows_one_side_of_its_page() {
    let side = |value: &str| key("frame-sizing", value, "frameSizing");
    assert_eq!(side("content-height"), json!("height"));
    assert_eq!(side("content-block-size"), json!("height"));
    assert_eq!(side("content-inline-size"), json!("width"));
    assert_eq!(side("auto"), json!(null));
    contains(&refused("frame-sizing", "content"), "auto, content-height");
}

#[test]
fn a_panel_that_scrolls_reads_what_a_scroll_pane_does() {
    let mut dom = Dom::default();
    let panel = dom.classed("panel", "", None);
    let css =
        "panel { overflow: auto; scroll-snap-type: y mandatory; overscroll-behavior: contain }";
    let computed = Styling::from_css(css).compute(&dom, panel);
    assert_eq!(computed.problems, Vec::<String>::new());
    let wire = wire_of(&computed);
    assert_eq!(wire["scrollSnapType"], json!(["y", "mandatory"]));
    assert_eq!(wire["overscrollY"], "contain");
}
