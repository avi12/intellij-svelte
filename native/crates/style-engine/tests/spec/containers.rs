//! `@container`, `@scope`, `:has()` in a sheet and `aspect-ratio`.

use std::collections::HashMap;

use serde_json::json;
use serde_json::Value;
use style_engine::cascade::BoxSize;
use style_engine::cascade::ComputedStyle;
use style_engine::cascade::Containment;
use style_engine::engine::Engine;
use style_engine::engine::Source;
use style_engine::environment::Environment;
use style_engine::media::parse_container_query;
use style_engine::selectors::parts::HostState;
use style_engine::stylesheet::parse_stylesheet;
use style_engine::values::explain_declaration;

use crate::support::contains;
use crate::support::light;
use crate::support::styled;
use crate::support::wire_of;
use crate::support::Dom;
use crate::support::Styling;

// Five times a font size of 20px, and three times 10px.
const TALL_ENOUGH: f64 = 101.0;
const WIDE_ENOUGH: f64 = 30.0;
const OUTER: u32 = 1;
const INNER: u32 = 2;
const BOX: u32 = 7;
const OUTER_SIZE: (f64, f64) = (900.0, 500.0);
const INNER_SIZE: (f64, f64) = (200.0, 300.0);

fn sized(width: f64, height: f64) -> Environment {
    Environment {
        width,
        height,
        ..light()
    }
}

fn holds(query: &str, width: f64, height: f64) -> bool {
    let parsed = parse_container_query(query).unwrap();
    parsed.test.matches(&sized(width, height), &mut Vec::new())
}

fn refusal(query: &str) -> String {
    parse_container_query(query).err().unwrap_or_default()
}

fn explained(property: &str, value: &str) -> String {
    explain_declaration(property, value).unwrap_or_default()
}

fn size(width: f64, height: f64) -> BoxSize {
    BoxSize { width, height }
}

#[test]
fn a_container_query_reads_names_range_syntax_and_block_size() {
    let named = "sidebar (inline-size > 300px)";
    assert_eq!(
        parse_container_query(named).unwrap().name.as_deref(),
        Some("sidebar")
    );
    assert!(holds(named, 301.0, 600.0));
    assert!(!holds(named, 300.0, 600.0));
    let plain = "(400px <= width <= 700px) and (min-height: 100px)";
    assert_eq!(parse_container_query(plain).unwrap().name, None);
    assert!(holds(plain, 500.0, 100.0));
    assert!(!holds(plain, 800.0, 100.0));
    assert!(holds("not (block-size < 10px)", 301.0, 20.0));
    contains(
        &refusal("scroll-state(snapped: x)"),
        "is not something the IDE says (it says scrollable, scrolled and stuck)",
    );
    contains(
        &refusal("(hover)"),
        "a container query cannot ask \"hover\"",
    );
    contains(&refusal("(width > banana)"), "length");
}

#[test]
fn the_nearest_ancestor_container_is_measured_by_name_when_one_is_asked() {
    let css = ".outer { container: shell / size }
        .inner { container-type: inline-size; container-name: card }
        .item { gap: 1px }
        @container (width > 300px) { .item { gap: 2px } }
        @container shell (width > 300px) { .item { padding: 3px } }
        @container card (height > 0px) { .item { margin: 4px } }";
    let mut dom = Dom::default();
    let outer = dom.classed("panel", "outer", None);
    let inner = dom.classed("panel", "inner", Some(outer));
    let item = dom.classed("label", "item", Some(inner));
    let sizes = HashMap::from([
        (OUTER, size(OUTER_SIZE.0, OUTER_SIZE.1)),
        (INNER, size(INNER_SIZE.0, INNER_SIZE.1)),
    ]);
    let styling = |container_id| {
        let mut found = Styling::from_css(css);
        found.container_id = container_id;
        found.sizes.clone_from(&sizes);
        found
    };
    let outer_style = styling(OUTER).compute(&dom, outer);
    let shell = &outer_style.style.containers[0];
    assert_eq!(
        (shell.id, shell.containment),
        (OUTER, Containment::Size),
        "{:?}",
        shell.names
    );
    assert_eq!(wire_of(&outer_style).get("containerType"), None);
    let mut within = styling(INNER);
    within.parent = Some(&outer_style.style);
    let inner_style = within.compute(&dom, inner);
    let ids: Vec<u32> = inner_style
        .style
        .containers
        .iter()
        .map(|found| found.id)
        .collect();
    assert_eq!(ids, [INNER, OUTER]);
    let mut below = styling(u32::MAX);
    below.parent = Some(&inner_style.style);
    let wire = wire_of(&below.compute(&dom, item));
    // The nearest container is the inline-size card, 200px wide: `(width > 300px)` fails; the
    // named shell is 900px. An inline-size container has no height to ask.
    assert_eq!(wire["rowGap"], 1);
    assert_eq!(wire["paddingTop"], 3);
    assert_eq!(wire.get("marginTop"), None);
}

#[test]
fn a_container_with_no_size_yet_matches_nothing_and_one_that_grows_matches_again() {
    let css = ".box { container-type: size } @container (min-width: 100px) { .item { gap: 5px } }";
    let mut dom = Dom::default();
    let outer = dom.classed("panel", "box", None);
    let item = dom.classed("label", "item", Some(outer));
    let mut styling = Styling::from_css(css);
    styling.container_id = BOX;
    let box_style = styling.compute(&dom, outer);
    let gap_with = |sizes: HashMap<u32, BoxSize>| {
        let mut below = Styling::from_css(css);
        below.parent = Some(&box_style.style);
        below.sizes = sizes;
        wire_of(&below.compute(&dom, item))["rowGap"].clone()
    };
    assert_eq!(gap_with(HashMap::new()), Value::Null);
    assert_eq!(gap_with(HashMap::from([(BOX, size(150.0, 10.0))])), 5);
}

#[test]
fn a_condition_that_cannot_be_read_is_skipped_with_the_file_named_and_nests_in_a_rule() {
    let css = "@container (color) { .a { gap: 1px } } .a { @container (width > 1px) { gap: 2px } }";
    let sheet = parse_stylesheet(css, "n.css", None);
    contains(
        &sheet.problems.join(","),
        "n.css: @container (color) is skipped: a container query cannot ask \"color\"",
    );
    assert_eq!(sheet.rules.len(), 1);
    assert_eq!(sheet.rules[0].containers.len(), 1);
}

// The style of the innermost of a chain of panels with these classes, each in the one before.
fn innermost(css: &str, classes: &[&str], sizes: &HashMap<u32, BoxSize>) -> Value {
    let mut dom = Dom::default();
    let mut parent: Option<(u32, ComputedStyle)> = None;
    for class in classes {
        let id = dom.classed("panel", class, parent.as_ref().map(|(id, _)| *id));
        let mut styling = Styling::from_css(css);
        styling.container_id = id;
        styling.sizes.clone_from(sizes);
        styling.parent = parent.as_ref().map(|(_, style)| style);
        let found = styling.compute(&dom, id);
        assert!(found.problems.is_empty(), "{:?}", found.problems);
        parent = Some((id, found.style));
    }

    serde_json::from_str(&parent.unwrap().1.wire.to_json()).unwrap()
}

#[test]
fn a_name_alone_asks_for_the_container_and_nothing_else() {
    let css = ".card { container-name: card } @container card { .item { gap: 1px } }";
    let none = HashMap::new();
    assert_eq!(innermost(css, &["card", "item"], &none)["rowGap"], 1);
    assert_eq!(
        innermost(css, &["other", "item"], &none).get("rowGap"),
        None
    );
}

#[test]
fn style_queries_ask_custom_properties_ranges_and_any_property() {
    let css = ".warm { --theme: warm; --gap: 1em; color: red; padding: 4px }
        .cold { --gap: 4px }
        .shell { container-name: shell }
        @container style(--theme: warm) { .item { gap: 1px } }
        @container style(--gap > 10px) { .item { margin: 2px } }
        @container not style(--theme) { .item { gap: 9px } }
        @container style((color: #f00) and (padding: 4px)) { .item { opacity: 0.5 } }
        @container style(color: blue) or style(--none: 1) { .item { opacity: 0.1 } }
        @container shell style(--gap: 4px) { .item { height: 3px } }";
    let none = HashMap::new();
    let warm = innermost(css, &["warm", "item"], &none);
    assert_eq!(warm["rowGap"], 1);
    assert_eq!(warm["marginTop"], 2);
    assert_eq!(warm["opacity"], 0.5);
    let cold = innermost(css, &["cold shell", "warm", "item"], &none);
    assert_eq!((&cold["rowGap"], &cold["height"]), (&json!(1), &json!(3)));
    let plain = innermost(css, &["cold", "item"], &none);
    assert_eq!(plain["rowGap"], 9);
    assert_eq!(plain.get("marginTop"), None);
}

#[test]
fn a_size_query_passes_over_containers_that_cannot_answer_and_counts_in_their_units() {
    let css = ".tall { container-type: size; font-size: 20px }
        .wide { container-type: inline-size }
        @container (height > 5em) { .item { gap: 1px } }
        @container (width >= calc(10px * 3)) { .item { padding: 2px } }";
    let sizes = HashMap::from([(0, size(1.0, TALL_ENOUGH)), (1, size(WIDE_ENOUGH, 1.0))]);
    let wire = innermost(css, &["tall", "wide", "item"], &sizes);
    assert_eq!(
        (&wire["rowGap"], &wire["paddingTop"]),
        (&json!(1), &json!(2))
    );
    let short = HashMap::from([(0, size(1.0, 1.0)), (1, size(WIDE_ENOUGH, 1.0))]);
    assert_eq!(
        innermost(css, &["tall", "wide", "item"], &short).get("rowGap"),
        None
    );
}

#[test]
fn container_values_are_checked_and_warn_by_property() {
    contains(
        &explained("container-type", "layout"),
        "supported: normal, size",
    );
    assert_eq!(explain_declaration("container", "side / inline-size"), None);
    contains(&explained("container", "side / flow"), "<name> / <type>");
    assert_eq!(explain_declaration("container-name", "a b"), None);
}

#[test]
fn has_in_a_stylesheet_styles_the_ancestor_and_is_flagged() {
    let css = ".card:has(.title) { gap: 9px }";
    assert!(parse_stylesheet(css, "h.css", None).has_relational);
    assert!(!parse_stylesheet(".a { gap: 1px }", "x.css", None).has_relational);
    let mut dom = Dom::default();
    let card = dom.classed("panel", "card", None);
    dom.classed("label", "title", Some(card));
    assert_eq!(styled(css, &dom, card)["rowGap"], 9);
}

#[test]
fn a_scope_has_a_root_a_scope_pseudo_class_and_a_limit() {
    let css = "@scope (.card) to (.limit) {
        .a { gap: 1px }
        :scope > .a { padding: 2px }
        :scope { margin: 3px }
    }";
    let mut dom = Dom::default();
    let card = dom.classed("panel", "card", None);
    let inside = dom.classed("label", "a", Some(card));
    let limit = dom.classed("panel", "limit", Some(card));
    let below = dom.classed("label", "a", Some(limit));
    let outside = dom.classed("label", "a", None);
    assert_eq!(styled(css, &dom, inside)["rowGap"], 1);
    assert_eq!(styled(css, &dom, inside)["paddingTop"], 2);
    assert_eq!(styled(css, &dom, below).get("rowGap"), None);
    assert_eq!(styled(css, &dom, outside).get("rowGap"), None);
    assert_eq!(styled(css, &dom, card)["marginTop"], 3);
}

#[test]
fn aspect_ratio_sizes_the_missing_side_and_a_box_with_neither_is_warned() {
    let mut dom = Dom::default();
    let style = json!({"style": "aspect-ratio: 16 / 9; width: 320px"});
    let wide = dom.add("panel", &style, None);
    let tall = dom.classed("panel", "t", None);
    let resolved = styled("", &dom, wide);
    assert_eq!(resolved["height"], 180);
    assert_eq!(resolved.get("aspectRatio"), None);
    assert_eq!(
        styled(".t { aspect-ratio: 0.5; height: 100px }", &dom, tall)["width"],
        50
    );
    let warned = Styling::from_css(".t { aspect-ratio: 2 }").compute(&dom, tall);
    contains(
        &warned.problems.join(","),
        "aspect-ratio of 2 and no width or height in px",
    );
    contains(&explained("aspect-ratio", "wide"), "is not a ratio");
    assert_eq!(explain_declaration("aspect-ratio", "auto 4 / 3"), None);
}

#[test]
fn a_scroll_state_query_asks_where_a_scroll_pane_can_go_and_went() {
    let css = ".list { container-type: scroll-state }
        @container scroll-state(scrollable: top) { .row { padding-top: 1px } }
        @container scroll-state((scrollable: bottom) and (scrolled: block-end)) { .row { padding-left: 2px } }
        @container scroll-state(scrolled: none) { .row { margin-top: 3px } }
        @container not scroll-state(scrollable) { .row { margin-left: 4px } }
        @container scroll-state(stuck: top) { .row { opacity: 0.5 } }";
    let mut engine = Engine::new();
    engine.set_stylesheets(&[Source {
        file: "a.css",
        css,
        scope: None,
    }]);
    let shown = serde_json::json!([
        {"op": "create", "id": 1, "tag": "scroll-pane"},
        {"op": "set", "id": 1, "name": "class", "value": "list"},
        {"op": "create", "id": 2, "tag": "label"},
        {"op": "set", "id": 2, "name": "class", "value": "row"},
        {"op": "children", "id": 1, "children": [2]},
        {"op": "surface", "surface": "tool", "children": [1]}
    ]);
    engine.apply(serde_json::from_value(shown).unwrap());
    let first = engine.flush();
    assert_eq!(first.states_wanted, [1]);
    assert_eq!(
        first.styles,
        [(2, Some("{\"marginTop\":3,\"marginLeft\":4}".to_owned()))]
    );
    engine.set_states(
        1,
        &[
            HostState::ScrollableTop,
            HostState::ScrollableBottom,
            HostState::ScrolledBottom,
            HostState::StuckTop,
        ],
    );
    assert_eq!(
        engine.flush().styles,
        [(
            2,
            Some("{\"paddingTop\":1,\"paddingLeft\":2,\"opacity\":0.5}".to_owned())
        )]
    );
}

#[test]
fn a_container_type_may_be_a_size_with_a_scroll_state() {
    for value in [
        "size scroll-state",
        "scroll-state inline-size",
        "scroll-state",
    ] {
        assert_eq!(
            explain_declaration("container-type", value),
            None,
            "{value}"
        );
    }

    for value in [
        "normal scroll-state",
        "size inline-size",
        "scroll-state scroll-state",
    ] {
        assert!(
            explain_declaration("container-type", value).is_some(),
            "{value}"
        );
    }
}
