//! Values, their translation into style keys, and the reasons a declaration does nothing.

use serde_json::json;
use style_engine::values::evaluate_value;
use style_engine::values::explain_declaration;
use style_engine::values::parse_color;
use style_engine::values::parse_length;
use style_engine::values::property_of;
use style_engine::values::split_value;

use crate::support::contains;
use crate::support::dark;
use crate::support::styled;
use crate::support::translated;
use crate::support::wire_of;
use crate::support::Dom;
use crate::support::Styling;

fn explained(property: &str, value: &str) -> String {
    explain_declaration(property, value).unwrap_or_default()
}

#[test]
fn lengths_colors_and_spaces_outside_parentheses() {
    assert_eq!(parse_length("12px"), Some(12.0));
    assert_eq!(parse_length("0"), Some(0.0));
    assert_eq!(parse_length("1em"), None);
    assert_eq!(parse_color("#f00").as_deref(), Some("#ff0000"));
    assert_eq!(parse_color("rgb(0, 128, 255)").as_deref(), Some("#0080ff"));
    assert_eq!(
        parse_color("rgba(255, 0, 0, 0.5)").as_deref(),
        Some("#ff000080")
    );
    assert_eq!(parse_color("papayawhip"), None);
    assert_eq!(
        split_value("1fr repeat(2, 10px) auto"),
        ["1fr", "repeat(2, 10px)", "auto"]
    );
}

#[test]
fn layout_sizes_grid_flex_shorthand_and_auto_resetting_a_size() {
    let mut dom = Dom::default();
    let panel = dom.add("panel", &json!({}), None);
    let wire = |css: &str| styled(&format!("panel {{ {css} }}"), &dom, panel);
    assert_eq!(
        wire("display: flex; flex-direction: column; align-items: flex-start; justify-content: center"),
        json!({"display": "flex", "flexDirection": "column", "alignItems": "start", "justifyContent": "center"})
    );
    assert_eq!(
        wire("grid-template-columns: 1fr repeat(2, 2fr) auto"),
        json!({"gridColumns": ["1fr", "2fr", "2fr", "auto"]})
    );
    assert_eq!(wire("flex: 1 1 0"), json!({"flexGrow": 1}));
    assert_eq!(wire("flex: none"), json!({"flexGrow": 0}));
    assert_eq!(
        wire("padding: 1px 2px"),
        json!({"paddingTop": 1, "paddingRight": 2, "paddingBottom": 1, "paddingLeft": 2})
    );
    assert_eq!(
        wire("width: 100px; min-height: 20px; max-width: 300px"),
        json!({"width": 100, "minHeight": 20, "maxWidth": 300})
    );
    assert_eq!(wire("width: 100px; width: auto"), json!({}));
    assert_eq!(
        wire("font-family: 'Fira Code', monospace; font-style: italic"),
        json!({"fontFamily": "Fira Code", "fontStyle": "italic"})
    );
    assert_eq!(
        wire("font-family: monospace"),
        json!({"fontFamily": "Monospaced"})
    );
}

#[test]
fn declarations_the_host_cannot_use_are_explained_by_property_and_value() {
    contains(
        &explained("opacity", ".5"),
        "\"opacity\" is not supported (the README lists",
    );
    contains(
        &explained("display", "inline"),
        "\"inline\" is not supported (supported: block, flex, grid, none)",
    );
    contains(&explained("gap", "1rem"), "not one or two lengths in px");
    assert_eq!(explain_declaration("gap", "var(--g)"), None);
    assert_eq!(explain_declaration("--anything", "1rem"), None);
    assert_eq!(explain_declaration("padding", "4px"), None);
}

#[test]
fn cursor_sends_its_keyword_inherit_keeps_the_inherited_one_and_a_bad_value_is_explained() {
    assert_eq!(
        translated("cursor", "pointer"),
        json!({"cursor": "pointer"})
    );
    assert_eq!(
        translated("cursor", "Not-Allowed"),
        json!({"cursor": "not-allowed"})
    );
    assert_eq!(translated("cursor", "auto"), json!({"cursor": "auto"}));
    assert_eq!(translated("cursor", "inherit"), json!({}));
    assert!(property_of("cursor").unwrap().is_inherited);
    assert_eq!(explain_declaration("cursor", "pointer"), None);
    contains(&explained("cursor", "hand"), "\"hand\" is not supported");
}

#[test]
fn calc_min_max_clamp_light_dark_and_color_mix() {
    let light = |value: &str| evaluate_value(value, false);
    assert_eq!(light("calc(10px + 2 * 4px)"), "18px");
    assert_eq!(light("calc((12px - 4px) / 2)"), "4px");
    assert_eq!(light("min(10px, 4px)"), "4px");
    assert_eq!(light("max(10px, calc(2px + 4px))"), "10px");
    assert_eq!(light("clamp(4px, 2px, 8px)"), "4px");
    assert_eq!(light("calc(50% + 4px)"), "calc(50% + 4px)");
    assert_eq!(light("light-dark(#fff, #000)"), "#fff");
    assert_eq!(evaluate_value("light-dark(#fff, #000)", true), "#000");
    assert_eq!(light("color-mix(in srgb, #000000, #ffffff)"), "#808080");
    assert_eq!(light("color-mix(in srgb, #ff0000 75%, #0000ff)"), "#bf0040");
    assert_eq!(explain_declaration("padding", "calc(4px * 2)"), None);
    contains(&explained("padding", "calc(4em)"), "not");
}

#[test]
fn light_dark_follows_the_theme_in_the_cascade() {
    let mut dom = Dom::default();
    let panel = dom.add("panel", &json!({}), None);
    let css = "panel { color: light-dark(#ffffff, #000000) }";
    assert_eq!(styled(css, &dom, panel), json!({"color": "#ffffff"}));
    let mut styling = Styling::from_css(css);
    styling.environment = dark();
    assert_eq!(
        wire_of(&styling.compute(&dom, panel)),
        json!({"color": "#000000"})
    );
}

#[test]
fn logical_properties_map_to_the_physical_sides() {
    let mut dom = Dom::default();
    let panel = dom.add("panel", &json!({}), None);
    let css = "panel { padding-inline: 2px 6px; margin-block-start: 3px; inline-size: 40px }";
    assert_eq!(
        styled(css, &dom, panel),
        json!({"paddingLeft": 2, "paddingRight": 6, "marginTop": 3, "width": 40})
    );
}

#[test]
fn inset_and_position_are_warned_with_the_reason_and_what_to_write() {
    for property in [
        "inset",
        "inset-inline",
        "inset-block-start",
        "top",
        "position",
    ] {
        let reason = explained(property, "0");
        contains(&reason, "the layout has no positioned elements");
        contains(&reason, "use margin, padding or a flex panel");
    }
}
