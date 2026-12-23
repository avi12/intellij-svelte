//! Which elements a selector picks.

use serde_json::json;
use style_engine::selectors::parse_selector;
use style_engine::selectors::parts::HostState;
use style_engine::selectors::parts::HostStates;

use crate::support::contains;
use crate::support::Dom;

const HAS_SPECIFICITY: u64 = 200;

fn refusal(selector: &str) -> String {
    parse_selector(selector).err().unwrap_or_default()
}

#[test]
fn tag_class_id_descendant_child_not_root_disabled_and_global() {
    let mut dom = Dom::default();
    let root = dom.classed("panel", "row wide", None);
    let attributes = json!({"class": "primary", "id": "go", "isEnabled": false});
    let button = dom.add("button", &attributes, Some(root));
    let cases = [
        (".row", root, true),
        ("panel.row.wide", root, true),
        (".row.narrow", root, false),
        (":root", root, true),
        (":root", button, false),
        (".row button", button, true),
        (".row > button", button, true),
        (".row > .primary", root, false),
        ("#go:disabled", button, true),
        ("button:not(.primary)", button, false),
        ("button:not(.other)", button, true),
        (":global(.row) button", button, true),
    ];
    for (selector, target, is_expected) in cases {
        assert_eq!(dom.matches(selector, target), is_expected, "{selector}");
    }

    contains(&refusal("button:clicked"), ":clicked is not supported");
}

#[test]
fn hover_active_and_focus_read_the_host_checked_and_indeterminate_the_attributes() {
    let mut dom = Dom::default();
    let button = dom.add("button", &json!({}), None);
    assert!(!dom.matches("button:hover", button));
    dom.tree
        .set_states(button, HostStates::from_states(&[HostState::Hover]));
    assert!(dom.matches("button:hover", button));
    assert!(!dom.matches("button:active", button));
    let held = [HostState::Active, HostState::Focus];
    dom.tree.set_states(button, HostStates::from_states(&held));
    assert!(dom.matches("button:focus:active", button));
    let checked = dom.add("check-box", &json!({"isSelected": true}), None);
    let unchecked = dom.add("check-box", &json!({}), None);
    let bar = dom.add("progress-bar", &json!({"isIndeterminate": true}), None);
    assert!(dom.matches("check-box:checked", checked));
    assert!(!dom.matches("check-box:checked", unchecked));
    assert!(dom.matches("progress-bar:indeterminate", bar));
}

#[test]
fn attribute_selectors_presence_equality_and_the_substring_forms() {
    let mut dom = Dom::default();
    let bar = dom.add("progress-bar", &json!({"value": 0.5}), None);
    assert!(dom.matches("progress-bar[value]", bar));
    assert!(dom.matches("progress-bar[value='0.5']", bar));
    assert!(dom.matches("progress-bar[value^=0]", bar));
    assert!(!dom.matches("progress-bar[value$=\"9\"]", bar));
    assert!(!dom.matches("progress-bar[max]", bar));
    contains(&refusal("button["), "cannot read");
}

#[test]
fn a_tab_is_aria_selected_and_checked_when_its_tabs_parent_selects_its_index() {
    let mut dom = Dom::default();
    let tabs = dom.add("tabs", &json!({"selectedIndex": 1}), None);
    let one = dom.add("tab", &json!({}), Some(tabs));
    let two = dom.add("tab", &json!({}), Some(tabs));
    assert!(!dom.matches("tab[aria-selected=true]", one));
    assert!(dom.matches("tab[aria-selected=true]", two));
    assert!(dom.matches("tab:checked", two));
}

#[test]
fn has_reads_child_and_descendant_relations_and_nests() {
    let mut dom = Dom::default();
    let card = dom.classed("panel", "card", None);
    let row = dom.classed("panel", "row", Some(card));
    dom.classed("label", "title", Some(row));
    let empty = dom.classed("panel", "card", None);
    let cases = [
        (".card:has(.title)", card, true),
        (".card:has(> .title)", card, false),
        (".card:has(> .row > .title)", card, true),
        (".card:has(> .row .title)", card, true),
        (".card:has(.nothing, .title)", card, true),
        (".card:not(:has(.title))", empty, true),
        (".card:has(.title)", empty, false),
    ];
    for (selector, target, is_expected) in cases {
        assert_eq!(dom.matches(selector, target), is_expected, "{selector}");
    }

    contains(&refusal(".a:has(.b"), "never closed");
    let parsed = parse_selector(".a:has(.b)").unwrap();
    assert_eq!(parsed.specificity, HAS_SPECIFICITY);
}

#[test]
fn positions_count_the_elements_of_the_parent() {
    let mut dom = Dom::default();
    let root = dom.classed("panel", "list", None);
    let first = dom.add("label", &json!({}), Some(root));
    let second = dom.add("button", &json!({}), Some(root));
    let third = dom.add("label", &json!({}), Some(root));
    let fourth = dom.add("label", &json!({}), Some(root));
    let cases = [
        (":first-child", first, true),
        (":first-child", second, false),
        (":last-child", fourth, true),
        (":only-child", first, false),
        ("button:only-of-type", second, true),
        ("label:first-of-type", third, false),
        ("label:last-of-type", fourth, true),
        (":nth-child(odd)", third, true),
        (":nth-child(even)", second, true),
        (":nth-child(2n + 1)", second, false),
        (":nth-child(3)", third, true),
        (":nth-child(-n+2)", third, false),
        (":nth-child(-n+2)", second, true),
        (":nth-last-child(1)", fourth, true),
        ("label:nth-of-type(2)", third, true),
        ("label:nth-last-of-type(3)", first, true),
        (":first-child:last-child", root, true),
        (":nth-child(1)", root, true),
    ];
    for (selector, target, is_expected) in cases {
        assert_eq!(dom.matches(selector, target), is_expected, "{selector}");
    }

    assert!(refusal(":nth-child(x)").contains("An+B"));
}

#[test]
fn sibling_combinators_and_has_after_the_element() {
    let mut dom = Dom::default();
    let root = dom.classed("panel", "form", None);
    let title = dom.classed("label", "title", Some(root));
    let field = dom.classed("text-field", "name", Some(root));
    let button = dom.classed("button", "go", Some(root));
    let cases = [
        (".title + .name", field, true),
        (".title + .go", button, false),
        (".title ~ .go", button, true),
        (".title~.go", button, true),
        (".form > .title + text-field", field, true),
        (".go ~ .title", title, false),
        (".title:has(+ .name)", title, true),
        (".title:has(~ .go)", title, true),
        (".name:has(~ .title)", field, false),
        ("[class~=go]", button, true),
    ];
    for (selector, target, is_expected) in cases {
        assert_eq!(dom.matches(selector, target), is_expected, "{selector}");
    }
}

#[test]
fn focus_within_asks_the_element_and_those_inside_it() {
    let mut dom = Dom::default();
    let root = dom.classed("panel", "card", None);
    let field = dom.add("text-field", &json!({}), Some(root));
    assert!(!dom.matches(".card:focus-within", root));
    dom.tree
        .set_states(field, HostStates::from_states(&[HostState::Focus]));
    assert!(dom.matches(".card:focus-within", root));
    assert!(dom.matches("text-field:focus-visible", field));
    assert!(parse_selector(".card:focus-within").unwrap().is_stateful);
    assert!(parse_selector(".a + .b").unwrap().is_relational);
    assert!(parse_selector("li:nth-child(2)").unwrap().is_relational);
    assert!(!parse_selector(".a > .b").unwrap().is_relational);
}
