//! The pseudo-classes read from what a component is and holds, and the names a selector may use.

use serde_json::json;
use serde_json::Value;
use style_engine::engine::Engine;
use style_engine::engine::Source;
use style_engine::selectors::parse_selector;
use style_engine::selectors::parts::HostState;
use style_engine::selectors::parts::HostStates;
use style_engine::stylesheet::parse_stylesheet;

use crate::support::contains;
use crate::support::styled;
use crate::support::Dom;

const HEBREW: &str = "he-IL";

fn matching(tag: &str, attributes: &Value, selectors: &[&str]) {
    let mut dom = Dom::default();
    let id = dom.add(tag, attributes, None);
    for selector in selectors {
        assert!(dom.matches(selector, id), "{tag} {attributes} {selector}");
    }
}

fn problems(css: &str) -> String {
    parse_stylesheet(css, "a.css", None).problems.join("\n")
}

#[test]
fn a_field_is_read_write_required_and_shows_its_placeholder() {
    let empty = json!({"placeholder": "Name", "value": "", "isRequired": true});
    let picks = [
        ":read-write",
        ":placeholder-shown",
        ":required",
        ":invalid",
        ":not(:valid)",
        ":not(:optional)",
        ":enabled",
    ];
    matching("text-field", &empty, &picks);
    let typed = json!({"placeholder": "Name", "value": "a"});
    let filled = [":not(:placeholder-shown)", ":optional", ":valid"];
    matching("text-field", &typed, &filled);
    let kept = json!({"isReadOnly": true, "isRequired": true});
    let barred = [":read-only", ":not(:valid)", ":not(:invalid)"];
    matching("text-area", &kept, &barred);
    matching("label", &json!({}), &[":read-only", ":not(:optional)"]);
    let unchecked = json!({"isRequired": true, "isSelected": false});
    matching("check-box", &unchecked, &[":required:invalid"]);
}

#[test]
fn a_number_is_in_or_out_of_range_and_on_or_off_its_step() {
    let inside = json!({"min": 1, "max": 9, "step": 2, "value": 3});
    matching("number-field", &inside, &[":in-range", ":valid"]);
    let outside = json!({"min": 1, "max": 9, "step": 2, "value": 11});
    matching("slider", &outside, &[":out-of-range", ":invalid"]);
    let between = json!({"min": 1, "max": 9, "step": 2, "value": 4});
    matching("number-field", &between, &[":in-range", ":invalid"]);
    let unlimited = [":not(:in-range)", ":not(:out-of-range)"];
    matching("number-field", &json!({"value": 4}), &unlimited);
}

#[test]
fn what_opens_the_default_button_links_and_every_component() {
    let open = json!({"isOpen": true});
    matching("dialog", &open, &[":open", ":modal"]);
    let popup = [":open", ":popover-open", ":not(:modal)"];
    matching("popup", &open, &popup);
    matching("reveal", &json!({"isOpen": false}), &[":not(:open)"]);
    matching("button", &json!({"isDefault": true}), &[":default"]);
    let link = [":any-link", ":LINK", ":defined", ":dir(ltr)"];
    matching("link", &json!({}), &link);
}

#[test]
fn a_dialog_is_valid_with_no_error_and_no_invalid_field() {
    let mut dom = Dom::default();
    let dialog = dom.add("dialog", &json!({"error": null}), None);
    let row = dom.add("panel", &json!({}), Some(dialog));
    let field = dom.add("text-field", &json!({"value": "a"}), Some(row));
    assert!(dom.matches("dialog:valid", dialog));
    dom.tree.set_attribute(field, "isRequired", json!(true));
    dom.tree.set_attribute(field, "value", json!(""));
    assert!(dom.matches("dialog:invalid", dialog));
    dom.tree.set_attribute(field, "value", json!("a"));
    dom.tree.set_attribute(dialog, "error", json!("Taken"));
    assert!(dom.matches("dialog:invalid", dialog));
}

#[test]
fn a_radio_button_is_indeterminate_until_one_beside_it_is_chosen() {
    let mut dom = Dom::default();
    let group = dom.add("panel", &json!({}), None);
    let first = dom.add("radio", &json!({"isSelected": false}), Some(group));
    let second = dom.add("radio", &json!({"isSelected": false}), Some(group));
    assert!(dom.matches(":indeterminate", first));
    dom.tree.set_attribute(second, "isSelected", json!(true));
    assert!(!dom.matches(":indeterminate", first));
}

#[test]
fn user_invalid_waits_until_the_user_changed_the_field_and_left_it() {
    let mut dom = Dom::default();
    let field = dom.add(
        "text-field",
        &json!({"value": "a", "isRequired": true}),
        None,
    );
    let focus = |dom: &mut Dom, states: &[HostState]| {
        dom.tree.set_states(field, HostStates::from_states(states));
    };
    focus(&mut dom, &[HostState::Focus]);
    dom.tree.set_attribute(field, "value", json!(""));
    assert!(dom.matches(":invalid:not(:user-invalid)", field));
    focus(&mut dom, &[]);
    assert!(dom.matches(":user-invalid", field));
    dom.tree.set_attribute(field, "value", json!("b"));
    assert!(dom.matches(":user-valid", field));
}

#[test]
fn lang_asks_the_language_of_the_ide() {
    let mut dom = Dom::default();
    let label = dom.add("label", &json!({}), None);
    dom.tree.set_language(HEBREW);
    for selector in [":lang(he)", ":lang(en, \"*-IL\")", ":lang(HE-il)"] {
        assert!(dom.matches(selector, label), "{selector}");
    }

    assert!(!dom.matches(":lang(en)", label));
}

#[test]
fn a_change_of_language_restyles() {
    let mut engine = Engine::new();
    engine.set_stylesheets(&[Source {
        file: "a.css",
        css: "label:lang(he) { gap: 1px }",
        scope: None,
    }]);
    let operations = json!([
        {"op": "create", "id": 1, "tag": "label"},
        {"op": "surface", "surface": "tool", "children": [1]}
    ]);
    engine.apply(serde_json::from_value(operations).unwrap());
    assert_eq!(engine.flush().styles.len(), 0);
    let host = json!({
        "reducedMotion": null, "contrast": null, "reducedTransparency": null, "forcedColors": null,
        "scale": 1, "hover": null, "anyHover": null, "pointer": null, "anyPointer": null,
        "update": null, "scripting": null, "displayMode": null, "locale": HEBREW, "colorBits": null
    });
    engine.set_environment(&serde_json::from_value(host).unwrap());
    assert_eq!(engine.flush().styles.len(), 1);
}

#[test]
fn nth_child_counts_the_siblings_of_a_selector() {
    let mut dom = Dom::default();
    let list = dom.classed("panel", "list", None);
    let rows: Vec<u32> = ["a", "a b", "b", "a b"]
        .iter()
        .map(|classes| dom.classed("label", classes, Some(list)))
        .collect();
    let cases = [
        (":nth-child(1 of .b)", rows[1], true),
        (":nth-child(1 of .b)", rows[0], false),
        (":nth-child(even of .b, .c)", rows[2], true),
        (":nth-last-child(1 of .a:not(.b))", rows[0], true),
        (":nth-last-child(1 OF .b)", *rows.last().unwrap(), true),
    ];
    for (selector, target, is_expected) in cases {
        assert_eq!(dom.matches(selector, target), is_expected, "{selector}");
    }

    let parsed = parse_selector(":nth-child(2n + 1 of #x)").unwrap();
    assert_eq!(parsed.specificity, 10_100);
}

#[test]
fn an_attribute_value_may_ignore_case_and_hold_anything_quoted() {
    let attributes = json!({"id": "Main", "tooltip": "a, b] c"});
    let picks = [
        "[id=main i]",
        "[id='MAIN' I]",
        "[id=\"Main\" s]",
        "[tooltip=\"a, b] c\"]",
        "[*|id]",
        "[|id]",
        "[ id ]",
    ];
    matching("label", &attributes, &picks);
    let mut dom = Dom::default();
    let label = dom.add("label", &attributes, None);
    assert!(!dom.matches("[id=main]", label));
    assert!(!dom.matches("[id=main s]", label));
    assert!(parse_selector("[id=main x]").is_err());
}

#[test]
fn a_name_may_hold_escapes_and_letters_of_any_script() {
    let mut dom = Dom::default();
    let label = dom.add(
        "label",
        &json!({"class": "md:flex w-1/2 כותרת", "id": "1a"}),
        None,
    );
    for selector in [
        ".md\\:flex",
        ".w-1\\/2",
        ".כותרת",
        "#\\31 a",
        ":is(.md\\:flex, .x)",
    ] {
        assert!(dom.matches(selector, label), "{selector}");
    }

    let css = ".md\\:flex, .x { gap: 1px }";
    assert_eq!(styled(css, &dom, label)["rowGap"], 1);
}

#[test]
fn what_nothing_can_match_is_left_out_of_a_list_and_says_why() {
    let css = "link:visited, link:hover { gap: 1px } link:not(:visited) { gap: 2px } :is(:fullscreen, .a) { gap: 3px }";
    let sheet = parse_stylesheet(css, "a.css", None);
    let counts: Vec<usize> = sheet
        .rules
        .iter()
        .map(|rule| rule.selectors.len())
        .collect();
    assert_eq!(counts, [1, 1, 1]);
    assert_eq!(sheet.problems.len(), 2, "{:?}", sheet.problems);
    contains(
        &sheet.problems[0],
        ":visited never matches here: an IDE keeps no history",
    );
    let mut dom = Dom::default();
    let link = dom.add("link", &json!({}), None);
    assert_eq!(styled(css, &dom, link)["rowGap"], 2);
    for (css, reason) in [
        ("::part(x) { gap: 1px }", "::part is on no component"),
        (":host(.a) { gap: 1px }", ":host() never matches here"),
        (":state(on) { gap: 1px }", "use a class or an [attribute]"),
        (".a:dir(rtl) { gap: 1px }", "use :lang()"),
        (
            "::view-transition-group(*) { gap: 1px }",
            "is on no component",
        ),
    ] {
        contains(&problems(css), reason);
        assert!(parse_stylesheet(css, "a.css", None).rules.is_empty());
    }

    contains(&problems(".a:hovr { gap: 1px }"), ":hovr is not supported");
}

#[test]
fn is_and_where_leave_out_what_they_cannot_read_and_not_fails() {
    let css = ":is(.a, :nonsense, .b::x) { gap: 1px } :not(:nonsense) { gap: 2px }";
    let sheet = parse_stylesheet(css, "a.css", None);
    assert_eq!(sheet.rules.len(), 1);
    assert_eq!(sheet.problems.len(), 3, "{:?}", sheet.problems);
    contains(&sheet.problems[0], "\":nonsense\" is left out");
}

#[test]
fn namespaces_take_the_components_as_html_elements() {
    let css = "@namespace url(http://www.w3.org/1999/xhtml);
        @namespace svg \"http://www.w3.org/2000/svg\";
        label { gap: 1px } svg|label { gap: 2px } *|label { padding: 3px }";
    let mut dom = Dom::default();
    let label = dom.add("label", &json!({}), None);
    let wire = styled(css, &dom, label);
    assert_eq!(
        (&wire["rowGap"], &wire["paddingTop"]),
        (&json!(1), &json!(3))
    );
    contains(
        &problems(css),
        "\"svg|label\" is in a namespace where no component is",
    );
    contains(
        &problems("x|label { gap: 1px }"),
        "no @namespace names the prefix \"x\"",
    );
    let foreign = "@namespace url(http://www.w3.org/2000/svg); label { gap: 1px }";
    contains(&problems(foreign), "where no component is");
}

#[test]
fn elements_at_the_top_of_a_surface_are_siblings() {
    let mut engine = Engine::new();
    engine.set_stylesheets(&[Source {
        file: "a.css",
        css: "label + button { gap: 1px } button:last-child { padding: 2px }",
        scope: None,
    }]);
    let apply = |engine: &mut Engine, operations: Value| {
        engine.apply(serde_json::from_value(operations).unwrap());
        engine.flush().styles
    };
    let shown = json!([
        {"op": "create", "id": 1, "tag": "label"},
        {"op": "create", "id": 2, "tag": "button"},
        {"op": "create", "id": 3, "tag": "label"},
        {"op": "surface", "surface": "tool", "children": [1, 2]}
    ]);
    let styles = apply(&mut engine, shown);
    assert_eq!(styles.len(), 1);
    contains(styles[0].1.as_deref().unwrap(), "\"paddingTop\":2");
    let longer = json!([{"op": "surface", "surface": "tool", "children": [1, 2, 3]}]);
    let styles = apply(&mut engine, longer);
    assert_eq!(
        styles[0].1.as_deref(),
        Some("{\"rowGap\":1,\"columnGap\":1}")
    );
}
