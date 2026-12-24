//! Anchors, the sides of them an element goes to, and what it falls back to.

use serde_json::json;
use style_engine::stylesheet::stylesheet_problems;

use crate::support::contains;
use crate::support::refused;
use crate::support::styled;
use crate::support::translated;
use crate::support::wire_of;
use crate::support::Dom;
use crate::support::Styling;

#[test]
fn anchors_are_named_with_two_dashes() {
    assert_eq!(
        translated("anchor-name", "--Tip, --menu"),
        json!({"anchorName": ["--Tip", "--menu"]})
    );
    assert_eq!(
        translated("anchor-scope", "all"),
        json!({"anchorScope": "all"})
    );
    assert_eq!(
        translated("position-anchor", "--Tip"),
        json!({"positionAnchor": "--Tip"})
    );
    assert_eq!(
        translated("position-anchor", "normal"),
        json!({"positionAnchor": null})
    );
    contains(&refused("anchor-name", "tip"), "two dashes");
    contains(&refused("position-anchor", "tip"), "such as --tip");
}

#[test]
fn an_area_is_where_it_is_down_and_across() {
    let area = |value: &str| translated("position-area", value)["positionArea"].clone();
    for (written, expected) in [
        ("top", ["start", "span-all"]),
        ("right", ["span-all", "right"]),
        ("bottom span-right", ["end", "span-right"]),
        ("span-left top", ["start", "span-left"]),
        ("center", ["center", "center"]),
        ("block-end inline-start", ["end", "start"]),
        ("inline-end center", ["center", "end"]),
        ("start end", ["start", "end"]),
        ("self-end span-self-start", ["end", "span-self-start"]),
        ("x-end y-start", ["start", "end"]),
        ("span-all start", ["span-all", "start"]),
    ] {
        assert_eq!(area(written), json!(expected), "{written}");
    }

    assert_eq!(
        translated("position-area", "none"),
        json!({"positionArea": null})
    );
    for wrong in [
        "top bottom",
        "top inline-start",
        "start self-end",
        "middle",
        "top left center",
    ] {
        contains(
            &refused("position-area", wrong),
            "is not a side of the anchor",
        );
    }
}

#[test]
fn fallbacks_are_flips_areas_and_rules() {
    assert_eq!(
        translated(
            "position-try-fallbacks",
            "flip-block, --below flip-inline, top left"
        ),
        json!({"positionTry": [
            {"flips": ["y"]},
            {"rule": "--below", "flips": ["x"]},
            {"area": ["start", "left"]},
        ]})
    );
    assert_eq!(
        translated("position-try", "most-height flip-y"),
        json!({"positionTryOrder": "height", "positionTry": [{"flips": ["y"]}]})
    );
    assert_eq!(
        translated("position-try", "none"),
        json!({"positionTryOrder": null, "positionTry": null})
    );
    contains(
        &refused("position-try-fallbacks", "flip-z"),
        "is not supported",
    );
    assert_eq!(
        translated("position-visibility", "anchors-visible no-overflow"),
        json!({"positionVisibility": ["anchor-visible", "no-overflow"]})
    );
    assert_eq!(
        translated("position-visibility", "always"),
        json!({"positionVisibility": ["always"]})
    );
}

#[test]
fn a_position_try_rule_is_sent_with_the_element_that_names_it() {
    let mut dom = Dom::default();
    let tip = dom.classed("panel", "tip", None);
    let css = "@position-try --below { position-area: bottom; margin-top: 1em; top: auto }
        .tip { position-try-fallbacks: --below flip-inline }";
    assert_eq!(
        styled(css, &dom, tip),
        json!({"positionTry": [{
            "flips": ["x"],
            "style": {"positionArea": ["end", "span-all"], "marginTop": 13, "top": null},
        }]})
    );
    let missing =
        Styling::from_css(".tip { position-try-fallbacks: --nowhere, flip-y }").compute(&dom, tip);
    assert_eq!(
        wire_of(&missing),
        json!({"positionTry": [{"flips": ["y"]}]})
    );
    contains(&missing.problems.join(" "), "names no @position-try rule");
}

#[test]
fn a_position_try_rule_only_places_and_sizes() {
    let css = "@position-try --below { position-area: bottom; color: red; width: 10px !important }";
    let problems = stylesheet_problems(css, "a.css", None);
    assert_eq!(problems.errors, Vec::<String>::new());
    contains(&problems.warnings.join(" "), "color is not a place");
    contains(&problems.warnings.join(" "), "width cannot be !important");
    let unnamed = stylesheet_problems("@position-try below { top: 0 }", "a.css", None);
    contains(&unnamed.warnings.join(" "), "two dashes");
}

#[test]
fn an_offset_is_a_length_a_share_or_a_side_of_an_anchor() {
    for (written, expected) in [
        ("50%", json!("50%")),
        ("calc(50% - 4px)", json!("calc(50% + -4px)")),
        ("Anchor(bottom)", json!("anchor(bottom)")),
        ("anchor(--Tip top)", json!("anchor(--Tip top)")),
        ("anchor(25% --Tip, 10px)", json!("anchor(--Tip 25%, 10px)")),
        (
            "calc(anchor(outside) + 4px)",
            json!("calc(1 * anchor(outside) + 1 * 4px)"),
        ),
        ("anchor-size(--Tip)", json!("anchor-size(--Tip height)")),
        ("anchor-size(inline, 5px)", json!("anchor-size(width, 5px)")),
    ] {
        assert_eq!(translated("top", written)["top"], expected, "{written}");
    }

    assert_eq!(
        translated("inset", "anchor(end) auto 10%")["left"],
        json!(null)
    );
    for wrong in [
        "anchor(left)",
        "anchor()",
        "anchor(--a --b top)",
        "anchor(top, red)",
    ] {
        contains(&refused("top", wrong), "anchor() or auto");
    }
}

#[test]
fn sizes_and_margins_are_measured_on_an_anchor_too() {
    assert_eq!(
        translated("min-width", "anchor-size(--Tip)")["minWidth"],
        json!("anchor-size(--Tip width)")
    );
    assert_eq!(
        translated("height", "calc(anchor-size() + 4px)")["height"],
        json!("calc(1 * anchor-size(height) + 1 * 4px)")
    );
    assert_eq!(
        translated("margin", "anchor-size() 0"),
        json!({
            "marginTop": "anchor-size(height)", "marginRight": 0,
            "marginBottom": "anchor-size(height)", "marginLeft": 0,
        })
    );
    contains(&refused("width", "anchor(left)"), "is not a size");
}
