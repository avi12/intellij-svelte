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

    contains(&refusal("button:visited"), ":visited is not supported");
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

    contains(&refusal(".a:has(+ .b)"), ":has(+ .b) is not supported");
    let parsed = parse_selector(".a:has(.b)").unwrap();
    assert_eq!(parsed.specificity, HAS_SPECIFICITY);
}
