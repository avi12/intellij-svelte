//! Nested rules, `&` and `@scope`.

use serde_json::json;
use serde_json::Value;
use style_engine::stylesheet::parse_stylesheet;

use crate::support::contains;
use crate::support::styled;
use crate::support::Dom;

fn gap_of(css: &str, dom: &Dom, id: u32) -> Value {
    styled(css, dom, id)
        .get("rowGap")
        .cloned()
        .unwrap_or_default()
}

fn problems(css: &str) -> String {
    parse_stylesheet(css, "n.css", None).problems.join("\n")
}

#[test]
fn the_nesting_selector_is_the_whole_rule_around_it() {
    let mut dom = Dom::default();
    let outer = dom.classed("panel", "outer", None);
    let card = dom.classed("panel", "card", Some(outer));
    let twin = dom.classed("panel", "card wide", Some(outer));
    let title = dom.classed("label", "title", Some(card));
    let cases = [
        (".card { & + & { gap: 1px } }", twin, 1),
        (".card { .outer & { gap: 1px } }", card, 1),
        (".card { > .title { gap: 1px } }", title, 1),
        (".card { + .wide { gap: 1px } }", twin, 1),
        (".card { &.wide { gap: 1px } }", twin, 1),
        (".wide { panel& { gap: 1px } }", twin, 1),
        (".title { :is(&, .x) { gap: 1px } }", title, 1),
        (".outer { :not(&) { gap: 1px } }", title, 1),
        // The parent matches as a whole: the card need not hold the outer panel.
        (".outer .title { .card & { gap: 1px } }", title, 1),
        // A list weighs as its heaviest selector, whichever matches.
        (
            "#x, .card { & .title { gap: 1px } } .outer .card .title { gap: 2px }",
            title,
            1,
        ),
    ];
    for (css, target, expected) in cases {
        assert_eq!(gap_of(css, &dom, target), json!(expected), "{css}");
    }

    contains(&problems("> .a { gap: 1px }"), "starts with a combinator");
}

#[test]
fn a_declaration_after_a_nested_rule_comes_after_it() {
    let mut dom = Dom::default();
    let card = dom.classed("panel", "card", None);
    let css = ".card { gap: 1px; & { gap: 2px } gap: 3px; @media (width > 0) { gap: 4px } @layer x { gap: 9px } }";
    assert_eq!(gap_of(css, &dom, card), 4);
    assert_eq!(gap_of(".card { & { gap: 2px } gap: 3px }", &dom, card), 3);
}

#[test]
fn a_part_can_have_queries_inside_but_is_no_element() {
    let mut dom = Dom::default();
    let label = dom.classed("label", "a", None);
    let css =
        ".a::before { content: \"x\"; @media (width > 0) { content: \"y\" } &.b { color: red } }";
    assert_eq!(styled(css, &dom, label)["parts"]["before"]["content"], "y");
    contains(
        &problems("::before .a { gap: 1px }"),
        "goes on after a pseudo-element",
    );
    contains(
        &problems("::before:hover { gap: 1px }"),
        "comes after a pseudo-element",
    );
}

#[test]
fn a_block_in_a_custom_property_and_strings_with_braces_end_nothing() {
    let mut dom = Dom::default();
    let label = dom.classed("label", "a", None);
    let css =
        ".a { --x: { a: b }; gap: 1px } .a::after { content: \"} /* ; */ {\" } .a { padding: 2px }";
    let wire = styled(css, &dom, label);
    assert_eq!(
        (&wire["rowGap"], &wire["paddingTop"]),
        (&json!(1), &json!(2))
    );
    assert_eq!(wire["parts"]["after"]["content"], "} /* ; */ {");
}

#[test]
fn a_scope_reaches_from_its_nearest_root_to_its_limits() {
    let mut dom = Dom::default();
    let light = dom.classed("panel", "light", None);
    let dark = dom.classed("panel", "dark", Some(light));
    let near = dom.classed("label", "a", Some(dark));
    let slot = dom.classed("panel", "slot", Some(light));
    let below = dom.classed("label", "a", Some(slot));
    // The nearer root wins whatever the order.
    let css = "@scope (.dark) { .a { gap: 1px } } @scope (.light) { .a { gap: 2px } }";
    assert_eq!(gap_of(css, &dom, near), 1);
    assert_eq!(gap_of(css, &dom, below), 2);
    let limited = "@scope (.light) to (:scope > .slot) { .a { gap: 3px } :scope { gap: 4px } }";
    assert_eq!(gap_of(limited, &dom, below), Value::Null);
    assert_eq!(gap_of(limited, &dom, near), 3);
    assert_eq!(gap_of(limited, &dom, light), 4);
    let relative = "@scope (.light) { > .dark { gap: 5px } & > .slot { gap: 6px } gap: 7px }";
    assert_eq!(gap_of(relative, &dom, dark), 5);
    assert_eq!(gap_of(relative, &dom, slot), 6);
    assert_eq!(gap_of(relative, &dom, light), 7);
}

#[test]
fn a_scope_may_have_no_root_or_be_inside_a_rule_or_another_scope() {
    let mut dom = Dom::default();
    let root = dom.classed("panel", "page", None);
    let card = dom.classed("panel", "card", Some(root));
    let body = dom.classed("panel", "body", Some(card));
    let label = dom.classed("label", "a", Some(body));
    let stray = dom.classed("panel", "body", Some(root));
    let outside = dom.classed("label", "a", Some(stray));
    let whole =
        "@scope { :scope { gap: 1px } .a { gap: 2px } } @scope to (.body) { .a { gap: 3px } }";
    assert_eq!(gap_of(whole, &dom, root), 1);
    assert_eq!(gap_of(whole, &dom, label), 2);
    let nested = ".card { @scope (& > .body) { .a { gap: 4px } gap: 5px } }";
    assert_eq!(gap_of(nested, &dom, label), 4);
    assert_eq!(gap_of(nested, &dom, body), 5);
    assert_eq!(gap_of(nested, &dom, outside), Value::Null);
    let double = "@scope (.card) { @scope (.body) { .a { gap: 6px } } }";
    assert_eq!(gap_of(double, &dom, label), 6);
    assert_eq!(gap_of(double, &dom, outside), Value::Null);
    contains(
        &problems("@scope .a { .b { gap: 1px } }"),
        "write @scope, @scope (<root>)",
    );
}
