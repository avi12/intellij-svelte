//! A component's scope and nested rules.

use serde_json::json;
use serde_json::Value;
use style_engine::stylesheet::parse_stylesheet;
use style_engine::stylesheet::scope_class_of;

use crate::support::styled;
use crate::support::wire_of;
use crate::support::Dom;
use crate::support::Styling;

const SCOPE: &str = "svelte-abc";

fn gap(pixels: u32) -> Value {
    json!({"rowGap": pixels, "columnGap": pixels})
}

fn scoped_wire(css: &str, dom: &Dom, id: u32) -> Value {
    let mut styling = Styling::from_css(css);
    styling.sheets = vec![(css, Some(SCOPE))];
    wire_of(&styling.compute(dom, id))
}

#[test]
fn a_selector_asks_for_the_scope_class_on_every_compound_and_global_escapes_it() {
    // The specificity counts the classes asked for: 100 each, a tag 1.
    const CASES: [(&str, u64); 12] = [
        (".a", 200),
        ("panel > .a, button", 301),
        (".a :global(.b)", 300),
        (":global(.b)", 100),
        (":global(.b):hover", 200),
        (":global(.b).c", 300),
        (":global .b .c", 200),
        (".a:not(.b)", 300),
        (".a:global(.b)", 300),
        (".a + .b ~ link", 501),
        (":root .a", 300),
        (":root:has(.a) .b", 400),
    ];
    for (selector, expected) in CASES {
        let css = format!("{selector} {{ gap: 1px }}");
        let sheet = parse_stylesheet(&css, "a.css", Some(SCOPE));
        assert_eq!(
            sheet.rules[0].selectors[0].specificity, expected,
            "{selector}"
        );
    }
}

#[test]
fn a_file_has_a_scope_class_of_its_own() {
    let first = scope_class_of("a/B.svelte");
    let hash = first.strip_prefix("svelte-").unwrap();
    let is_base_36 = !hash.is_empty()
        && hash
            .chars()
            .all(|letter| letter.is_ascii_digit() || letter.is_ascii_lowercase());
    assert!(is_base_36, "{first}");
    assert_ne!(first, scope_class_of("a/C.svelte"));
}

#[test]
fn a_scoped_rule_reaches_only_elements_with_the_scope_class_and_global_reaches_all() {
    let css = ".title { gap: 4px } :global(.loose) { gap: 6px } :global { .deep { gap: 8px } }";
    let mut dom = Dom::default();
    let mine = dom.classed("panel", &format!("title loose {SCOPE}"), None);
    let loose = dom.classed("panel", "loose", None);
    let other = dom.classed("panel", "title", None);
    let deep = dom.classed("panel", "deep", None);
    let tagged = dom.classed("button", SCOPE, None);
    let bare = dom.add("button", &json!({}), None);
    assert_eq!(scoped_wire(css, &dom, mine), gap(4));
    assert_eq!(scoped_wire(css, &dom, loose), gap(6));
    assert_eq!(scoped_wire(css, &dom, other), json!({}));
    assert_eq!(styled(css, &dom, other), gap(4));
    assert_eq!(scoped_wire(css, &dom, deep), gap(8));
    let margin = "button { margin: 3px }";
    assert_eq!(scoped_wire(margin, &dom, tagged)["marginTop"], 3);
    assert_eq!(scoped_wire(margin, &dom, bare), json!({}));
}

#[test]
fn nested_rules_become_flat_rules_and_nested_media_keeps_its_place() {
    let css = ".card { gap: 4px; & .title { gap: 5px } > .row { gap: 6px } &.wide { gap: 7px }
      @media (width < 500px) { gap: 1px } .a, .b { color: red } }";
    let sheet = parse_stylesheet(css, "n.css", None);
    assert!(sheet.problems.is_empty(), "{:?}", sheet.problems);
    let selectors: Vec<&str> = sheet
        .rules
        .iter()
        .map(|rule| &*rule.selector_text)
        .collect();
    assert_eq!(
        selectors,
        [
            ".card",
            ".card .title",
            ".card > .row",
            ".card.wide",
            ".card",
            ".card .a, .card .b"
        ]
    );
    assert_eq!(sheet.rules[4].media.len(), 1);
}

#[test]
fn nesting_works_with_scope() {
    let css = ".card { & .title { gap: 5px } :global(.x) { gap: 2px } }";
    let mut dom = Dom::default();
    let card = dom.classed("panel", &format!("card {SCOPE}"), None);
    let title = dom.classed("label", &format!("title {SCOPE}"), Some(card));
    let other = dom.classed("label", "x", Some(card));
    assert_eq!(scoped_wire(css, &dom, title), gap(5));
    assert_eq!(scoped_wire(css, &dom, other), gap(2));
}
