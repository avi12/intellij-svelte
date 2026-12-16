//! Values, their translation into style keys, and the reasons a declaration does nothing.

use serde_json::json;
use style_engine::stylesheet::stylesheet_problems;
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
    assert_eq!(parse_color("papayawhip").as_deref(), Some("#ffefd5"));
    assert_eq!(parse_color("notacolor"), None);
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
    assert_eq!(wire("flex: 1 1 0"), json!({"flexGrow": 1, "flexShrink": 1}));
    assert_eq!(wire("flex: none"), json!({"flexGrow": 0, "flexShrink": 0}));
    assert_eq!(
        wire("flex: 2 0 auto"),
        json!({"flexGrow": 2, "flexShrink": 0})
    );
    assert_eq!(wire("flex: 1"), json!({"flexGrow": 1, "flexShrink": 1}));
    assert_eq!(wire("flex-shrink: 0"), json!({"flexShrink": 0}));
    assert_eq!(wire("flex-grow: 3"), json!({"flexGrow": 3}));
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
        &explained("float", "left"),
        "\"float\" is not supported (the README lists",
    );
    contains(
        &explained("display", "inline"),
        "\"inline\" is not supported (supported: block, flex, grid, none)",
    );
    contains(&explained("gap", "1fr"), "not one or two lengths in px");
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
    assert_eq!(explain_declaration("flex-shrink", "0"), None);
    contains(&explained("flex-shrink", "-1"), "\"-1\" is not supported");
    contains(&explained("flex", "1 1 10px"), "is not supported");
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
    contains(&explained("padding", "calc(4fr)"), "not");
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
fn position_offsets_order_and_z_index_reach_the_host() {
    assert_eq!(
        translated("position", "Absolute"),
        json!({"position": "absolute"})
    );
    assert_eq!(
        translated("inset", "1px -2px"),
        json!({"top": 1, "right": -2, "bottom": 1, "left": -2})
    );
    assert_eq!(
        translated("inset", "1px 2px 3px"),
        json!({"top": 1, "right": 2, "bottom": 3, "left": 2})
    );
    assert_eq!(translated("left", "auto"), json!({"left": null}));
    assert_eq!(translated("inset-block-end", "4px"), json!({"bottom": 4}));
    assert_eq!(translated("z-index", "-3"), json!({"zIndex": -3}));
    assert_eq!(translated("order", "2"), json!({"order": 2}));
    contains(&explained("order", "1.5"), "not an integer");
    assert_eq!(
        translated("flex-flow", "column wrap"),
        json!({"flexDirection": "column", "flexWrap": "wrap"})
    );
}

#[test]
fn grid_rows_and_named_areas_reach_the_host() {
    assert_eq!(
        translated("grid-template-rows", "auto repeat(2, 1fr)"),
        json!({"gridRows": ["auto", "1fr", "1fr"]})
    );
    assert_eq!(
        translated("grid-template-areas", "\"head head\" 'side main'"),
        json!({"gridAreas": ["head head", "side main"]})
    );
    contains(
        &explained("grid-template-areas", "\"a b\" \"c\""),
        "the same number of columns",
    );
    assert_eq!(translated("grid-area", "main"), json!({"gridArea": "main"}));
    contains(&explained("grid-area", "1 / 2"), "the name of an area");
}

#[test]
fn values_that_cannot_work_in_a_panel_are_explained_and_tolerated() {
    contains(
        &explained("position", "fixed"),
        "not a page with a viewport",
    );
    contains(&explained("position", "sticky"), "no child can hold still");
    contains(
        &explained("overflow", "hidden auto"),
        "put the content in a scroll pane",
    );
    contains(
        &explained("overflow-x", "visible"),
        "Swing clips every element",
    );
    assert_eq!(explain_declaration("overflow", "clip"), None);
    let problems = stylesheet_problems(".a { position: sticky; overflow: scroll }", "a.css", None);
    assert_eq!(problems.errors.len(), 0);
    assert_eq!(problems.warnings.len(), 2);
}

#[test]
fn a_relative_color_reads_the_channels_of_its_origin() {
    let color = |value: &str| parse_color(value);
    assert_eq!(color("rgb(from #ff0000 b g r)").as_deref(), Some("#0000ff"));
    assert_eq!(
        color("rgb(from red r g b / 50%)").as_deref(),
        Some("#ff000080")
    );
    assert_eq!(
        color("hsl(from red h s calc(l - 25))").as_deref(),
        Some("#800000")
    );
    assert_eq!(color("oklch(from red l c h)").as_deref(), Some("#ff0000"));
    assert_eq!(
        color("color(from red srgb g r b)").as_deref(),
        Some("#00ff00")
    );
}

#[test]
fn one_side_of_a_border_wins_until_a_later_border_writes_over_it() {
    let mut dom = Dom::default();
    let panel = dom.add("panel", &json!({}), None);
    let css = "panel { border: 1px solid #000; border-inline-start: 3px solid #f00 }";
    let wire = styled(css, &dom, panel);
    assert_eq!(wire["borderWidth"], 1);
    assert_eq!(wire["borderLeftWidth"], 3);
    assert_eq!(wire["borderLeftColor"], "#ff0000");
    let css = "panel { border-top-width: 3px; border: 1px solid #000 }";
    assert_eq!(styled(css, &dom, panel).get("borderTopWidth"), None);
}
