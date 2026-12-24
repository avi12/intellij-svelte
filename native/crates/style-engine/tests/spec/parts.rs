//! Pseudo-elements, host states in the engine, and the properties a tag reads.

use serde_json::json;
use serde_json::Value;
use style_engine::engine::Engine;
use style_engine::engine::Operation;
use style_engine::engine::Source;
use style_engine::selectors::parse_selector;
use style_engine::selectors::parts::HostState;
use style_engine::selectors::parts::HostStates;

use crate::support::contains;
use crate::support::styled;
use crate::support::wire_of;
use crate::support::Dom;
use crate::support::Styling;

fn wants_states(css: &str) -> bool {
    let mut engine = Engine::new();
    engine.set_stylesheets(&[Source {
        file: "hover.css",
        css,
        scope: None,
    }]);
    let operations: Vec<Operation> = serde_json::from_value(json!([
        {"op": "create", "id": 1, "tag": "button"},
        {"op": "surface", "surface": "tool", "children": [1]}
    ]))
    .unwrap();
    engine.apply(operations);
    !engine.flush().states_wanted.is_empty()
}

#[test]
fn only_a_stylesheet_with_a_host_state_asks_the_host_to_report() {
    assert!(!wants_states("button { color: red }"));
    assert!(wants_states("button:hover { color: red }"));
}

#[test]
fn pseudo_elements_resolve_into_the_parts_of_the_style() {
    let css = "progress-bar { height: 6px; border-radius: 3px }
        progress-bar::-webkit-progress-bar { background-color: #eee; border-radius: 3px }
        progress-bar::-webkit-progress-value { background-color: #08f }";
    let mut dom = Dom::default();
    let bar = dom.add("progress-bar", &json!({}), None);
    let result = Styling::from_css(css).compute(&dom, bar);
    assert!(result.problems.is_empty(), "{:?}", result.problems);
    let wire = wire_of(&result);
    assert_eq!(wire["height"], 6);
    assert_eq!(
        wire["parts"],
        json!({
            "track": {"backgroundColor": "#eeeeee", "borderRadius": 3},
            "fill": {"backgroundColor": "#0088ff"}
        })
    );
}

#[test]
fn a_part_keeps_what_the_host_reads_and_warns_about_the_rest() {
    let mut dom = Dom::default();
    let bar = dom.add("progress-bar", &json!({}), None);
    let label = dom.add("label", &json!({}), None);
    let value = "progress-bar::-webkit-progress-value { background-color: #08f; color: red }";
    let filled = Styling::from_css(value).compute(&dom, bar);
    contains(
        &filled.problems.join("\n"),
        "color: red } does nothing: this part reads only",
    );
    let placeholder = Styling::from_css("label::placeholder { color: red }").compute(&dom, label);
    contains(
        &placeholder.problems.join("\n"),
        "<label> has no ::placeholder",
    );
    assert_eq!(wire_of(&placeholder).get("parts"), None);
    let refusal = parse_selector("button::thumb").err().unwrap_or_default();
    contains(&refusal, "::thumb is not supported");
}

#[test]
fn a_state_decides_the_rule_and_a_property_the_tag_does_not_read_warns_once_named() {
    let mut dom = Dom::default();
    let button = dom.add("button", &json!({}), None);
    dom.tree
        .set_states(button, HostStates::from_states(&[HostState::Hover]));
    let css = "button { background-color: #eee } button:hover { background-color: #ddd; scrollbar-width: none }";
    let hovered = Styling::from_css(css).compute(&dom, button);
    let wire = wire_of(&hovered);
    assert_eq!(wire["backgroundColor"], "#dddddd");
    assert_eq!(wire.get("scrollbarWidth"), None);
    contains(
        &hovered.problems.join("\n"),
        "scrollbar-width: none } does nothing: <button> does not read it",
    );
    let broad = Styling::from_css("* { scrollbar-width: none }").compute(&dom, button);
    assert!(broad.problems.is_empty(), "{:?}", broad.problems);
}

#[test]
fn the_border_shorthand_scrollbar_and_text_decoration_translate() {
    let css = "text-field { border: 1px solid #888; caret-color: #f00 }
        scroll-pane { scrollbar-color: #444 #111; scrollbar-width: thin }
        link { text-decoration: underline }";
    let mut dom = Dom::default();
    let field = dom.add("text-field", &json!({}), None);
    let pane = dom.add("scroll-pane", &json!({}), None);
    let button = dom.add("button", &json!({}), None);
    let wire: Value = styled(css, &dom, field);
    assert_eq!(wire["borderWidth"], 1);
    assert_eq!(wire["borderColor"], "#888888");
    assert_eq!(wire["caretColor"], "#ff0000");
    let scrolled = styled(css, &dom, pane);
    assert_eq!(scrolled["scrollbarThumb"], "#444444");
    assert_eq!(scrolled["scrollbarTrack"], "#111111");
    assert_eq!(scrolled["scrollbarWidth"], "thin");
    assert_eq!(
        styled("button { border: none }", &dom, button)["borderWidth"],
        0
    );
}

#[test]
fn before_and_after_generate_content_only_when_asked() {
    let css = ".row { color: #ff0000 }
        .row::before { content: \"> \" attr(title); font-weight: bold }
        .row:after { background-color: #000 }
        label::after { content: \" *\" }";
    let mut dom = Dom::default();
    let row = dom.add("panel", &json!({"class": "row", "title": "Name"}), None);
    let result = Styling::from_css(css).compute(&dom, row);
    assert!(result.problems.is_empty(), "{:?}", result.problems);
    assert_eq!(
        wire_of(&result)["parts"],
        json!({"before": {"color": "#ff0000", "content": "> Name", "fontWeight": 700}})
    );

    let label = dom.add("label", &json!({}), None);
    assert_eq!(
        styled(css, &dom, label)["parts"],
        json!({"after": {"content": " *"}})
    );
}

#[test]
fn generated_content_in_a_text_has_the_look_of_letters_and_no_box() {
    let css = "label::before { content: \"a\"; color: red; width: 10px } .x { content: \"b\" }";
    let mut dom = Dom::default();
    let label = dom.add("label", &json!({"class": "x"}), None);
    let result = Styling::from_css(css).compute(&dom, label);
    assert_eq!(
        wire_of(&result)["parts"]["before"],
        json!({"content": "a", "color": "#ff0000"})
    );
    let problems = result.problems.join("\n");
    contains(
        &problems,
        "width: 10px } does nothing: this part reads only content",
    );
    contains(&problems, "content applies only to ::before and ::after");
}

#[test]
fn empty_is_an_element_with_no_child_and_no_text() {
    let mut dom = Dom::default();
    let root = dom.add("panel", &json!({}), None);
    let bare = dom.add("label", &json!({"text": ""}), Some(root));
    let written = dom.add("label", &json!({"text": "a"}), Some(root));
    assert!(dom.matches(":empty", bare));
    assert!(!dom.matches(":empty", written));
    assert!(!dom.matches(":empty", root));
}

#[test]
fn a_change_of_an_attribute_a_rule_reads_restyles_the_element() {
    let mut engine = Engine::new();
    engine.set_stylesheets(&[Source {
        file: "a.css",
        css: "label:empty { color: red } label::after { content: attr(title) }",
        scope: None,
    }]);
    let apply = |engine: &mut Engine, operations: Value| {
        engine.apply(serde_json::from_value(operations).unwrap());
        engine.flush().styles
    };
    apply(
        &mut engine,
        json!([
            {"op": "create", "id": 1, "tag": "label"},
            {"op": "surface", "surface": "tool", "children": [1]}
        ]),
    );
    for (name, value) in [("text", "a"), ("title", "t")] {
        let styles = apply(
            &mut engine,
            json!([{"op": "set", "id": 1, "name": name, "value": value}]),
        );
        assert_eq!(styles.len(), 1, "{name}");
    }
}

#[test]
fn a_dialog_a_check_box_and_a_combo_box_have_parts_of_their_own() {
    let css = "dialog { --shade: #00000080 }
        dialog::backdrop { background-color: var(--shade) }
        check-box::checkmark { color: red }
        combo-box::picker(select) { background-color: black; color: white }
        combo-box::picker-icon { color: red }";
    let mut dom = Dom::default();
    let expected = [
        (
            "dialog",
            json!({"backdrop": {"backgroundColor": "#00000080"}}),
        ),
        ("check-box", json!({"checkmark": {"color": "#ff0000"}})),
        (
            "combo-box",
            json!({
                "picker": {"backgroundColor": "#000000", "color": "#ffffff"},
                "picker-icon": {"color": "#ff0000"}
            }),
        ),
    ];
    for (tag, parts) in expected {
        let id = dom.add(tag, &json!({}), None);
        assert_eq!(styled(css, &dom, id)["parts"], parts, "{tag}");
    }
}
