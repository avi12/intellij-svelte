//! `inherit`, `initial`, `unset`, `revert`, `revert-layer`, `revert-rule` and `all`.

use serde_json::json;
use serde_json::Value;
use style_engine::values::explain_declaration;
use style_engine::values::registry;

use crate::support::styled;
use crate::support::wire_of;
use crate::support::Dom;
use crate::support::Styling;

const KEYWORDS: [&str; 6] = [
    "inherit",
    "initial",
    "unset",
    "revert",
    "revert-layer",
    "revert-rule",
];

// The style of a `panel` styled by the same sheet.
fn styled_under(css: &str, dom: &Dom, parent: u32, id: u32) -> Value {
    let above = Styling::from_css(css).compute(dom, parent);
    let mut styling = Styling::from_css(css);
    styling.parent = Some(&above.style);
    let result = styling.compute(dom, id);
    assert!(result.problems.is_empty(), "{:?}", result.problems);
    wire_of(&result)
}

fn pair(tag: &str) -> (Dom, u32, u32) {
    let mut dom = Dom::default();
    let parent = dom.classed("panel", "above", None);
    let child = dom.classed(tag, "child", Some(parent));
    (dom, parent, child)
}

#[test]
fn every_property_takes_every_keyword() {
    for property in registry().properties {
        for keyword in KEYWORDS {
            let problem = explain_declaration(property.name, keyword);
            assert_eq!(problem, None, "{}: {keyword}", property.name);
        }
    }

    assert!(explain_declaration("all", "red").is_some());
    assert!(explain_declaration("colour", "inherit").is_some());
}

#[test]
fn inherit_takes_the_parents_value_also_of_what_does_not_inherit() {
    let (dom, parent, child) = pair("button");
    let css = ".above { width: 200px; padding: 6px; border: 2px solid #f00 }
        .child { width: inherit; padding-left: inherit; border: inherit; min-width: inherit }";
    let wire = styled_under(css, &dom, parent, child);
    assert_eq!(wire["width"], 200);
    assert_eq!(wire["paddingLeft"], 6);
    assert_eq!(wire["borderWidth"], 2);
    assert_eq!(wire["borderColor"], "#ff0000");
    assert_eq!(wire.get("paddingTop"), None);
    assert_eq!(wire.get("minWidth"), None);
}

#[test]
fn initial_takes_the_native_look_away_and_revert_brings_it_back() {
    let (dom, parent, child) = pair("button");
    let css = ".above { color: #f00 } .child { background-color: initial; border: initial; padding: initial; color: initial }";
    let wire = styled_under(css, &dom, parent, child);
    assert_eq!(wire["backgroundColor"], "#00000000");
    assert_eq!(wire["borderWidth"], 0);
    assert_eq!(wire["paddingTop"], 0);
    assert_eq!(wire.get("color"), None);
    let reverted = ".above { color: #f00 }
        button { background-color: #000; border: 1px solid #000; color: #000 }
        .child { background-color: revert; border: revert; color: revert }";
    assert_eq!(
        styled_under(reverted, &dom, parent, child),
        json!({"color": "#ff0000"})
    );
}

#[test]
fn unset_inherits_what_inherits_and_resets_the_rest() {
    let (dom, parent, child) = pair("button");
    let css = ".above { color: #f00; opacity: 0.5 }
        button { color: #000; opacity: 0.2; background-color: #000 }
        .child { color: unset; opacity: unset; background-color: UNSET }";
    let wire = styled_under(css, &dom, parent, child);
    assert_eq!(wire["color"], "#ff0000");
    assert_eq!(wire.get("opacity"), None);
    assert_eq!(wire["backgroundColor"], "#00000000");
}

#[test]
fn revert_layer_and_revert_rule_give_what_is_below() {
    let mut dom = Dom::default();
    let target = dom.classed("panel", "a", None);
    let css = "@layer base, theme;
        @layer base { .a { gap: 1px; padding: 3px } }
        @layer theme { panel { gap: 2px } .a { gap: revert-layer; padding: 9px; padding: revert-rule } }";
    let wire = styled(css, &dom, target);
    assert_eq!(wire["rowGap"], 1);
    assert_eq!(wire["paddingTop"], 3);
    let rule = "panel { gap: 2px } .a { gap: 5px; gap: revert-rule }";
    assert_eq!(styled(rule, &dom, target)["rowGap"], 2);
    let chained = "panel { gap: 2px } .a { gap: revert-rule } .a:root { gap: revert-rule }";
    assert_eq!(styled(chained, &dom, target)["rowGap"], 2);
    let sided = "panel { border: 1px solid #000; border-top: 4px solid #000 } .a { border: 9px solid #000; border: revert-rule }";
    let wire = styled(sided, &dom, target);
    assert_eq!(
        (&wire["borderWidth"], &wire["borderTopWidth"]),
        (&json!(1), &json!(4))
    );
}

#[test]
fn the_style_attribute_is_a_layer_of_its_own_and_wins_among_important_ones() {
    let mut dom = Dom::default();
    let reverted = dom.add(
        "panel",
        &json!({"class": "a", "style": "gap: revert-layer"}),
        None,
    );
    assert_eq!(styled(".a { gap: 3px }", &dom, reverted)["rowGap"], 3);
    let important = dom.add("panel", &json!({"style": "gap: 1px !important"}), None);
    let css = "@layer base { panel { gap: 5px !important } }";
    assert_eq!(styled(css, &dom, important)["rowGap"], 1);
}

#[test]
fn all_decides_every_property_but_the_custom_ones() {
    let (dom, parent, child) = pair("button");
    let css = ".above { color: #f00 }
        button { --gap: 4px; color: #000; opacity: 0.4; background-color: #000 }
        .child { all: unset; margin-top: var(--gap) }";
    let wire = styled_under(css, &dom, parent, child);
    assert_eq!(wire["color"], "#ff0000");
    assert_eq!(wire["backgroundColor"], "#00000000");
    assert_eq!(wire["marginTop"], 4);
    assert_eq!(wire.get("opacity"), None);
    let reverted = "button { color: #000; opacity: 0.4 } .child { all: revert }";
    assert_eq!(styled_under(reverted, &dom, parent, child), json!({}));
}

#[test]
fn a_custom_property_takes_the_keywords_and_a_variable_may_hold_one() {
    let (dom, parent, child) = pair("label");
    let css = ".above { --gap: 4px; --away: 5px; color: #f00 }
        label { --gap: 9px; color: #000 }
        .child { --gap: inherit; --away: initial; --word: inherit;
          margin-top: var(--gap); margin-left: var(--away, 7px); color: var(--none, inherit) }";
    let wire = styled_under(css, &dom, parent, child);
    assert_eq!(wire["marginTop"], 4);
    assert_eq!(wire["marginLeft"], 7);
    assert_eq!(wire["color"], "#ff0000");
    let layered =
        "label { --gap: 1px } .child { --gap: 2px; --gap: revert-rule; margin-top: var(--gap) }";
    assert_eq!(
        styled_under(layered, &dom, parent, child)["marginTop"],
        json!(1)
    );
}

#[test]
fn a_part_inherits_from_the_element_it_is_of() {
    let mut dom = Dom::default();
    let field = dom.classed("text-field", "a", None);
    let css = ".a { color: #f00 } .a::placeholder { color: inherit; font-style: italic; font-style: unset }";
    assert_eq!(
        styled(css, &dom, field)["parts"],
        json!({"placeholder": {"color": "#ff0000"}})
    );
}
