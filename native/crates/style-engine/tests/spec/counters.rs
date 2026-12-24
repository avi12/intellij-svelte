//! Counters, quotes and the marks of list items, which depend on the elements before.

use serde_json::{json, Value};
use style_engine::engine::{Engine, Operation, Source};

const FIRST: u32 = 2;
const SECOND: u32 = 3;
const THIRD: u32 = 4;
const FOURTH: u32 = 5;
const INNER: u32 = 6;
const LAST_INNER: u32 = 7;
const NESTED: u32 = 100;

/// A panel (id 1) of labels, each `(id, class)`, and a nested panel of more after them.
fn shown(css: &str, items: &[(u32, &str)], nested: &[(u32, &str)]) -> (Engine, Vec<(u32, Value)>) {
    let mut ops = vec![json!({"op": "create", "id": 1, "tag": "panel"})];
    ops.push(json!({"op": "set", "id": 1, "name": "class", "value": "list"}));
    let mut label = |id: u32, class: &str| {
        ops.push(json!({"op": "create", "id": id, "tag": "label"}));
        ops.push(json!({"op": "set", "id": id, "name": "class", "value": class}));
        id
    };
    let mut children: Vec<u32> = items.iter().map(|(id, class)| label(*id, class)).collect();
    let below: Vec<u32> = nested.iter().map(|(id, class)| label(*id, class)).collect();
    if !below.is_empty() {
        ops.push(json!({"op": "create", "id": NESTED, "tag": "panel"}));
        ops.push(json!({"op": "set", "id": NESTED, "name": "class", "value": "list"}));
        ops.push(json!({"op": "children", "id": NESTED, "children": below}));
        children.push(NESTED);
    }

    ops.push(json!({"op": "children", "id": 1, "children": children}));
    ops.push(json!({"op": "surface", "surface": "main", "children": [1]}));
    let mut engine = Engine::new();
    engine.set_stylesheets(&[Source {
        file: "a.css",
        css,
        scope: None,
    }]);
    engine.apply(operations(&ops));
    let styles = flushed(&mut engine);
    (engine, styles)
}

fn operations(ops: &[Value]) -> Vec<Operation> {
    ops.iter()
        .map(|operation| serde_json::from_value(operation.clone()).unwrap())
        .collect()
}

fn flushed(engine: &mut Engine) -> Vec<(u32, Value)> {
    let result = engine.flush();
    assert!(result.problems.is_empty(), "{:?}", result.problems);
    result
        .styles
        .into_iter()
        .map(|(id, json)| {
            (
                id,
                json.map_or(Value::Null, |json| serde_json::from_str(&json).unwrap()),
            )
        })
        .collect()
}

fn content(styles: &[(u32, Value)], id: u32, part: &str) -> String {
    styles
        .iter()
        .find(|(found, _)| *found == id)
        .and_then(|(_, style)| style.pointer(&format!("/parts/{part}/content"))?.as_str())
        .unwrap_or("(none)")
        .to_owned()
}

fn contents(styles: &[(u32, Value)], ids: &[u32], part: &str) -> Vec<String> {
    ids.iter().map(|id| content(styles, *id, part)).collect()
}

const ITEMS: &[(u32, &str)] = &[(FIRST, "item"), (SECOND, "item"), (THIRD, "item")];

#[test]
fn counts_the_elements_before() {
    let css = ".list { counter-reset: step 4 } .item { counter-increment: step }
        .item::before { content: counter(step) \". \" }";
    let (mut engine, styles) = shown(css, ITEMS, &[]);
    assert_eq!(
        contents(&styles, &[FIRST, SECOND, THIRD], "before"),
        ["5. ", "6. ", "7. "]
    );
    // An element taken away renumbers those after it, which nothing else restyles.
    engine.apply(operations(&[
        json!({"op": "children", "id": 1, "children": [3, 4]}),
        json!({"op": "dispose", "id": 2}),
    ]));
    let styles = flushed(&mut engine);
    assert_eq!(contents(&styles, &[3, 4], "before"), ["5. ", "6. "]);
}

#[test]
fn counters_join_every_level() {
    let css = ".list { counter-reset: section } .item::before {
        counter-increment: section; content: counters(section, \".\", upper-roman) }";
    let nested = &[(INNER, "item"), (LAST_INNER, "item")];
    let (_, styles) = shown(css, &[(FIRST, "item"), (SECOND, "item")], nested);
    assert_eq!(
        contents(&styles, &[FIRST, SECOND, INNER, LAST_INNER], "before"),
        ["I", "II", "II.I", "II.II"]
    );
}

#[test]
fn a_list_item_gets_the_mark_of_its_style() {
    let item = |rest: &str| format!(".item {{ display: list-item }} {rest}");
    let marks = |css: &str| {
        let (_, styles) = shown(&item(css), ITEMS, &[]);
        contents(&styles, &[FIRST, SECOND, THIRD], "marker")
    };
    assert_eq!(marks(""), ["\u{2022} ", "\u{2022} ", "\u{2022} "]);
    assert_eq!(
        marks(".list { list-style: decimal inside }"),
        ["1. ", "2. ", "3. "]
    );
    assert_eq!(
        marks(".list { list-style-type: \"- \" }"),
        ["- ", "- ", "- "]
    );
    assert_eq!(
        marks(".list { list-style-type: none }"),
        ["(none)", "(none)", "(none)"]
    );
    assert_eq!(
        marks(".list { counter-reset: reversed(list-item); list-style-type: decimal }"),
        ["3. ", "2. ", "1. "]
    );
    assert_eq!(
        marks(
            "@counter-style thumbs { system: cyclic; symbols: \"y\" \"n\"; suffix: \") \" } .list { list-style-type: thumbs }"
        ),
        ["y) ", "n) ", "y) "]
    );
    assert_eq!(
        marks(".item::marker { content: \"[\" counter(list-item, lower-alpha) \"]\"; color: red }"),
        ["[a]", "[b]", "[c]"]
    );
    let (_, styles) = shown(&item(".list { list-style: inside }"), ITEMS, &[]);
    assert_eq!(
        styles.iter().find(|(id, _)| *id == FIRST).unwrap().1["parts"]["marker"]["markerPosition"],
        "inside"
    );
}

#[test]
fn a_nested_list_counts_on_its_own() {
    let css = ".item { display: list-item; list-style-type: decimal }";
    let (_, styles) = shown(
        css,
        &[(FIRST, "item"), (SECOND, "item")],
        &[(INNER, "item"), (LAST_INNER, "item")],
    );
    assert_eq!(
        contents(&styles, &[FIRST, SECOND, INNER, LAST_INNER], "marker"),
        ["1. ", "2. ", "1. ", "2. "]
    );
}

#[test]
fn quotes_follow_their_depth() {
    let css = ".list { quotes: \"<\" \">\" \"(\" \")\" } .open::before { content: open-quote }
        .close::after { content: close-quote }";
    let items = &[
        (FIRST, "open"),
        (SECOND, "open close"),
        (THIRD, "close"),
        (FOURTH, "close"),
    ];
    let (_, styles) = shown(css, items, &[]);
    assert_eq!(contents(&styles, &[FIRST, SECOND], "before"), ["<", "("]);
    assert_eq!(
        contents(&styles, &[SECOND, THIRD, FOURTH], "after"),
        [")", ">", ""]
    );
}

#[test]
fn a_picture_and_an_alternative_text_go_to_the_host() {
    let css =
        ".item::before { content: url(\"data:image/svg+xml;base64,PHN2Zy8+\") \" \" / \"New\" }";
    let (_, styles) = shown(css, &[(FIRST, "item")], &[]);
    let part = &styles.iter().find(|(id, _)| *id == FIRST).unwrap().1["parts"]["before"];
    assert_eq!(part["contentAlt"], "New");
    assert_eq!(part["content"], " ");
    assert_eq!(part["contentPieces"].as_array().map(Vec::len), Some(2));
    assert!(part.get("contentValue").is_none());
}

#[test]
fn a_picture_takes_the_place_of_a_text() {
    let css = ".item { content: url(\"data:image/svg+xml;base64,PHN2Zy8+\") / \"Logo\" }";
    let (_, styles) = shown(css, &[(FIRST, "item")], &[]);
    let style = &styles.iter().find(|(id, _)| *id == FIRST).unwrap().1;
    assert_eq!(style["contentPieces"].as_array().map(Vec::len), Some(1));
    assert_eq!(style["contentAlt"], "Logo");
    assert!(style.get("content").is_none());
}
