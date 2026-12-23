//! The parser's rules and the cascade over them.

use serde_json::json;
use serde_json::Value;
use style_engine::stylesheet::parse_stylesheet;

use crate::support::contains;
use crate::support::dark;
use crate::support::light;
use crate::support::styled;
use crate::support::wire_of;
use crate::support::Dom;
use crate::support::Styling;

const NARROW: f64 = 500.0;

fn gap(pixels: u32) -> Value {
    json!({"rowGap": pixels, "columnGap": pixels})
}

#[test]
fn the_parser_reads_rules_and_media_blocks_and_names_what_it_skips() {
    let css = "/* c */ .a, .b { color: red; gap: 4px !important }
      @media (max-width: 600px) { .a { gap: 0 } }
      @font-face { font-family: x }
      @import \"x.css\";
      .c { .d { color: blue } }
      .e:visited { color: red }";
    let sheet = parse_stylesheet(css, "s.css", None);
    assert_eq!(sheet.rules.len(), 3);
    let declared: Vec<_> = sheet.rules[0]
        .declarations
        .iter()
        .map(|found| (&*found.property, &*found.value, found.is_important))
        .collect();
    assert_eq!(declared, [("color", "red", false), ("gap", "4px", true)]);
    assert_eq!(sheet.rules[1].media.len(), 1);
    assert_eq!(sheet.rules[2].selector_text, ".c .d");
    assert_eq!(sheet.problems.len(), 3);
    let problems = sheet.problems.join("\n");
    contains(
        &problems,
        "@font-face is skipped: it needs a font-family and a src url()",
    );
    contains(
        &problems,
        ".e:visited { ... }: :visited never matches here: an IDE keeps no history",
    );
}

#[test]
fn specificity_beats_order_order_breaks_ties_and_important_and_inline_win() {
    let mut dom = Dom::default();
    let target = dom.classed("panel", "row", None);
    let inline = dom.add("panel", &json!({"class": "row", "style": "gap: 1px"}), None);
    assert_eq!(
        styled(".row { gap: 8px } panel { gap: 2px }", &dom, target),
        gap(8)
    );
    assert_eq!(
        styled("panel { gap: 2px } panel { gap: 3px }", &dom, target),
        gap(3)
    );
    assert_eq!(
        styled(
            "panel { gap: 2px !important } .row { gap: 8px }",
            &dom,
            target
        ),
        gap(2)
    );
    assert_eq!(styled(".row { gap: 8px !important }", &dom, inline), gap(8));
    assert_eq!(styled(".row { gap: 8px }", &dom, inline), gap(1));
}

#[test]
fn media_rules_follow_the_environment() {
    let mut dom = Dom::default();
    let target = dom.classed("panel", "row", None);
    let css = ".row { padding: 12px } @media (max-width: 600px) { .row { padding: 4px } } @media (prefers-color-scheme: dark) { .row { color: #fff } }";
    let wire_in = |environment| {
        let mut styling = Styling::from_css(css);
        styling.environment = environment;
        wire_of(&styling.compute(&dom, target))
    };
    let mut narrow = light();
    narrow.width = NARROW;
    assert_eq!(wire_in(light())["paddingTop"], 12);
    assert_eq!(wire_in(narrow)["paddingTop"], 4);
    assert_eq!(wire_in(light())["color"], Value::Null);
    assert_eq!(wire_in(dark())["color"], "#ffffff");
}

#[test]
fn custom_properties_inherit_and_var_takes_a_fallback() {
    let mut dom = Dom::default();
    let panel = dom.add("panel", &json!({}), None);
    let label = dom.add("label", &json!({}), Some(panel));
    let rules = "label { padding: var(--space); gap: var(--none, 3px); margin: var(--none) }";
    let above = format!("panel {{ --space: 6px; color: #00f; font-weight: bold }} {rules}");
    let parent = Styling::from_css(&above).compute(&dom, panel);
    let below = format!("panel {{ --space: 6px }} {rules}");
    let mut styling = Styling::from_css(&below);
    styling.parent = Some(&parent.style);
    let result = styling.compute(&dom, label);
    let wire = wire_of(&result);
    assert_eq!(wire["paddingLeft"], 6);
    assert_eq!(wire["rowGap"], 3);
    assert_eq!(wire["marginTop"], Value::Null);
    assert_eq!(wire["color"], "#0000ff");
    assert_eq!(wire["fontWeight"], 700);
    assert_eq!(result.problems.len(), 1);
    contains(
        &result.problems[0],
        "margin: var(--none) } uses a custom property that is not set",
    );
}

#[test]
fn an_inline_declaration_that_does_nothing_is_reported() {
    let mut dom = Dom::default();
    let target = dom.add("panel", &json!({"style": "float: left; gap: 4px"}), None);
    let result = Styling::from_css("").compute(&dom, target);
    assert_eq!(wire_of(&result), gap(4));
    contains(
        &result.problems.join(","),
        "style=\"float: left; gap: 4px\" { float: left } the property \"float\" is not supported",
    );
}

#[test]
fn is_where_and_not_take_selector_lists_and_where_has_no_specificity() {
    let mut dom = Dom::default();
    let target = dom.classed("panel", "a", None);
    assert_eq!(styled(":is(.a, .b) { gap: 1px }", &dom, target), gap(1));
    assert_eq!(styled(":not(.a, .b) { gap: 1px }", &dom, target), json!({}));
    assert_eq!(
        styled("panel:not(.x .y) { gap: 2px }", &dom, target),
        gap(2)
    );
    assert_eq!(
        styled(":where(.a) { gap: 1px } panel { gap: 3px }", &dom, target),
        gap(3)
    );
}

#[test]
fn a_later_layer_beats_an_earlier_one_and_unlayered_rules_beat_every_layer() {
    let mut dom = Dom::default();
    let target = dom.classed("panel", "a", None);
    let css =
        "@layer base, theme; @layer theme { panel { gap: 2px } } @layer base { .a { gap: 1px } }";
    assert_eq!(styled(css, &dom, target), gap(2));
    let unlayered = format!("{css} panel {{ gap: 9px }}");
    assert_eq!(styled(&unlayered, &dom, target), gap(9));
}

#[test]
fn unsupported_at_rules_still_name_the_file() {
    let sheet = parse_stylesheet("@font-face { font-family: x }", "c.css", None);
    contains(
        &sheet.problems.join(","),
        "c.css: @font-face is skipped: it needs a font-family and a src url()",
    );
}

#[test]
fn a_registered_property_has_an_initial_value_a_type_and_may_not_inherit() {
    let css = "@property --size { syntax: \"<length>\"; inherits: false; initial-value: 4px }
        .outer { --size: 20px }
        .wrong { --size: red }
        * { gap: var(--size) }";
    let mut dom = Dom::default();
    let outer = dom.classed("panel", "outer", None);
    let inner = dom.classed("panel", "wrong", Some(outer));
    let styling = Styling::from_css(css);
    let parent = styling.compute(&dom, outer);
    assert_eq!(wire_of(&parent)["rowGap"], 20);
    let child = styled(css, &dom, inner);
    assert_eq!(child["rowGap"], 4);
}
