//! The functions that read the element, the window or a definition of the stylesheet's own.

use serde_json::json;
use serde_json::Value;
use style_engine::engine::Engine;
use style_engine::engine::Source;
use style_engine::stylesheet::parse_stylesheet;
use style_engine::values::explain_declaration;

use crate::support::contains;
use crate::support::dark;
use crate::support::wire_of;
use crate::support::Dom;
use crate::support::Styling;

// The style of a label with these attributes, which nothing is wrong with.
fn labelled(css: &str, attributes: &Value) -> Value {
    let mut dom = Dom::default();
    let label = dom.add("label", attributes, None);
    let result = Styling::from_css(css).compute(&dom, label);
    assert!(result.problems.is_empty(), "{:?}", result.problems);
    wire_of(&result)
}

fn label_with(declarations: &str) -> Value {
    labelled(&format!("label {{ {declarations} }}"), &json!({}))
}

fn problems(css: &str) -> String {
    parse_stylesheet(css, "f.css", None).problems.join("\n")
}

#[test]
fn an_attribute_is_read_as_a_type() {
    let attributes =
        json!({"gap": 4, "tint": "#f00", "size": "2em", "share": "0.5", "title": "a \"b\""});
    let css = "label {
        row-gap: attr(gap px);
        flex-grow: attr(gap type(<number>), 1);
        color: attr(tint type(<color>));
        padding-top: attr(size type(<length>));
        padding-left: attr(none px, attr(gap px));
        padding-right: attr(tint px, 7px);
        opacity: attr(share number);
        margin-top: calc(attr(gap px) * 2);
    }
    label::after { content: attr(title) attr(none) attr(none, \"-\") }";
    let wire = labelled(css, &attributes);
    assert_eq!((&wire["rowGap"], &wire["flexGrow"]), (&json!(4), &json!(4)));
    assert_eq!(wire["color"], "#ff0000");
    assert_eq!(wire["paddingTop"], 26);
    assert_eq!(wire["paddingLeft"], 4);
    assert_eq!(wire["paddingRight"], 7);
    assert_eq!(wire["opacity"], 0.5);
    assert_eq!(wire["marginTop"], 8);
    assert_eq!(wire["parts"]["after"]["content"], "a \"b\"-");
}

#[test]
fn a_change_of_an_attribute_a_value_reads_restyles_the_element() {
    let mut engine = Engine::new();
    engine.set_stylesheets(&[Source {
        file: "a.css",
        css: "label { --size: attr(size px); width: var(--size) }",
        scope: None,
    }]);
    let shown = json!([
        {"op": "create", "id": 1, "tag": "label"},
        {"op": "set", "id": 1, "name": "size", "value": 3},
        {"op": "surface", "surface": "tool", "children": [1]}
    ]);
    engine.apply(serde_json::from_value(shown).unwrap());
    engine.flush();
    let change = json!([{"op": "set", "id": 1, "name": "size", "value": 5}]);
    engine.apply(serde_json::from_value(change).unwrap());
    contains(
        engine.flush().styles[0].1.as_deref().unwrap(),
        "\"width\":5",
    );
}

#[test]
fn env_has_no_insets_and_falls_back_for_what_a_window_lacks() {
    let wire = label_with(
        "padding-top: env(safe-area-inset-top, 9px); padding-left: calc(2px + env(safe-area-inset-left));
         margin-top: env(titlebar-area-height, 3px); margin-left: env(viewport-segment-width 0 0, 4px)",
    );
    assert_eq!(wire["paddingTop"], 0);
    assert_eq!(wire["paddingLeft"], 2);
    assert_eq!(wire["marginTop"], 3);
    assert_eq!(wire["marginLeft"], 4);
}

#[test]
fn if_takes_the_value_of_the_first_condition_that_holds() {
    let wire = label_with(
        "--theme: warm; --size: 12px;
         padding-top: if(style(--theme: cold): 1px; style(--theme: warm): 2px; else: 3px);
         padding-left: if(style(--size > 10px) and (not style(--none)): 4px; else: 5px);
         margin-top: if(media(print): 1px; media(width >= 100px): 6px; else: 7px);
         margin-left: calc(1px + if(supports(display: flex): 8px; else: 9px));
         opacity: if(supports(selector(:visited)): 0.1; else: 0.5);
         color: if(style(--a: b): red;); gap: 1px",
    );
    assert_eq!(wire["paddingTop"], 2);
    assert_eq!(wire["paddingLeft"], 4);
    assert_eq!(wire["marginTop"], 6);
    assert_eq!(wire["marginLeft"], 9);
    assert_eq!(wire["opacity"], 0.5);
    assert_eq!(wire.get("color"), None);
}

#[test]
fn sibling_functions_count_the_elements_of_the_parent() {
    let mut dom = Dom::default();
    let list = dom.classed("panel", "list", None);
    let rows = ["row"; 3].map(|class| dom.classed("label", class, Some(list)));
    let css = ".row { padding-top: calc(sibling-index() * 2px); padding-left: calc(1px * sibling-count()) }";
    let wire = wire_of(&Styling::from_css(css).compute(&dom, rows[1]));
    assert_eq!(
        (&wire["paddingTop"], &wire["paddingLeft"]),
        (&json!(4), &json!(3))
    );
}

#[test]
fn a_function_has_parameters_types_defaults_locals_and_queries() {
    let css = "@function --double(--size <length>) returns <length> { result: calc(var(--size) * 2) }
        @function --tint(--dark, --light: --shade(#fff)) { --chosen: var(--light); @media (prefers-color-scheme: dark) { --chosen: var(--dark) } result: var(--chosen) }
        @function --shade(--color <color>) returns <color> { result: var(--color) }
        @function --first(--list <length>#) { result: var(--list) }
        @function --plain() { result: 1px; result: var(--outer, 2px) }
        label { --outer: 3px;
          padding-top: --double(2em); padding-left: calc(1px + --double(--double(1px)));
          padding-right: --plain(); margin-top: --first({4px}); color: --tint(#000) }";
    let wire = labelled(css, &json!({}));
    assert_eq!(wire["paddingTop"], 52);
    assert_eq!(wire["paddingLeft"], 5);
    assert_eq!(wire["paddingRight"], 3);
    assert_eq!(wire["marginTop"], 4);
    assert_eq!(wire["color"], "#ffffff");
    let mut dom = Dom::default();
    let label = dom.add("label", &json!({}), None);
    let mut styling = Styling::from_css(css);
    styling.environment = dark();
    assert_eq!(wire_of(&styling.compute(&dom, label))["color"], "#000000");
}

#[test]
fn a_function_that_cannot_answer_leaves_the_property_unset_and_a_broken_one_is_named() {
    let css = "@function --size(--a <length>) returns <length> { result: var(--a) }
        @function --loop() { result: --loop() }
        label { padding-top: 5px; padding-top: --size(red); margin-top: --none(1px); gap: --size(); width: --loop() }";
    let mut dom = Dom::default();
    let label = dom.add("label", &json!({}), None);
    let result = Styling::from_css(css).compute(&dom, label);
    assert_eq!(result.problems.len(), 4, "{:?}", result.problems);
    assert_eq!(wire_of(&result), json!({"paddingTop": 0}));
    for (css, reason) in [
        ("@function --a { result: 1 }", "write @function"),
        ("@function --a() { --b: 1 }", "it has no result"),
        ("@function --a(b) { result: 1 }", "is not a parameter"),
        (
            "@function --a() { color: red; result: 1 }",
            "neither result nor",
        ),
    ] {
        contains(&problems(css), reason);
    }
}

#[test]
fn a_custom_property_is_worked_out_where_it_is_set_and_one_that_asks_for_itself_is_not() {
    let css = "@property --typed { syntax: \"<length>\"; inherits: true; initial-value: 0px }
        .above { --unit: 1px; --copy: var(--unit); --typed: 2em; font-size: 10px; --turn: var(--back); --back: var(--turn) }
        .below { --unit: 9px; font-size: 30px; padding-top: var(--copy); padding-left: var(--typed); margin-top: var(--turn, 6px) }";
    let mut dom = Dom::default();
    let above = dom.classed("panel", "above", None);
    let below = dom.classed("label", "below", Some(above));
    let parent = Styling::from_css(css).compute(&dom, above);
    let mut styling = Styling::from_css(css);
    styling.parent = Some(&parent.style);
    let wire = wire_of(&styling.compute(&dom, below));
    assert_eq!(wire["paddingTop"], 1);
    assert_eq!(wire["paddingLeft"], 20);
    assert_eq!(wire["marginTop"], 6);
}

#[test]
fn inherit_as_a_function_gives_the_parents_custom_property() {
    let css = ".above { --depth: 1 } .below { --depth: calc(inherit(--depth) + 1); padding-top: calc(var(--depth) * 1px) }";
    let mut dom = Dom::default();
    let above = dom.classed("panel", "above", None);
    let below = dom.classed("label", "below", Some(above));
    let parent = Styling::from_css(css).compute(&dom, above);
    let mut styling = Styling::from_css(css);
    styling.parent = Some(&parent.style);
    assert_eq!(wire_of(&styling.compute(&dom, below))["paddingTop"], 2);
}

#[test]
fn a_value_that_waits_for_the_element_is_not_judged_before() {
    for value in [
        "attr(x px)",
        "--mine(1)",
        "if(else: 1px)",
        "calc(sibling-index() * 1px)",
    ] {
        assert_eq!(explain_declaration("width", value), None, "{value}");
    }

    assert!(explain_declaration("width", "attribute(x)").is_some());
}

#[test]
fn a_step_of_an_animation_reads_the_same_functions() {
    let css = "@function --far(--by) { result: calc(var(--by) * 3px) }
        @keyframes grow { to { width: attr(size px); height: --far(2); opacity: if(media(print): 0; else: 0.5) } }
        label { animation: grow 1s }";
    let wire = labelled(css, &json!({"size": 7}));
    let step = &wire["keyframes"]["100"];
    assert_eq!(
        (&step["width"], &step["height"], &step["opacity"]),
        (&json!(7), &json!(6), &json!(0.5)),
        "{wire}"
    );
}
