//! Flex, box alignment, sizes, spacing, overflow and containment.

use serde_json::json;
use serde_json::Value;
use style_engine::cascade::ComputedStyle;
use style_engine::values::explain_declaration;

use crate::support::contains;
use crate::support::refused;
use crate::support::styled;
use crate::support::translated;
use crate::support::Dom;
use crate::support::Styling;

#[track_caller]
fn reads(property: &str, key: &str, cases: &[(&str, Value)]) {
    for (value, expected) in cases {
        assert_eq!(
            translated(property, value).get(key),
            Some(expected),
            "{property}: {value}"
        );
    }
}

#[test]
fn display_names_a_box_and_what_it_makes_of_its_children() {
    reads(
        "display",
        "display",
        &[
            ("inline", json!("inline-block")),
            ("inline-block", json!("inline-block")),
            ("Inline-Flex", json!("inline-flex")),
            ("inline flex", json!("inline-flex")),
            ("block grid", json!("grid")),
            ("flow-root", json!("block")),
            ("inline flow-root", json!("inline-block")),
            ("list-item", json!("list-item")),
            ("block flow list-item", json!("list-item")),
            ("inline-table", json!("inline-table")),
            ("table-cell", json!("table-cell")),
            ("contents", json!("contents")),
        ],
    );
    contains(&refused("display", "ruby"), "cannot work here: Swing");
    contains(&refused("display", "flex grid"), "is not supported");
    contains(&refused("display", "block inline"), "is not supported");
}

#[test]
fn a_flex_panel_runs_and_wraps_every_way() {
    assert_eq!(
        translated("flex-flow", "column-reverse wrap"),
        json!({"flexDirection": "column-reverse", "flexWrap": "wrap"})
    );
    reads(
        "flex-wrap",
        "flexWrap",
        &[
            ("balance", json!("balance")),
            ("wrap balance", json!("balance")),
            ("balance wrap-reverse", json!("wrap-reverse balance")),
        ],
    );
    contains(&refused("flex-wrap", "nowrap balance"), "is not supported");
}

#[test]
fn flex_takes_any_basis() {
    let cases = [
        ("1", json!([1, 1, "0%"])),
        ("2 0", json!([2, 0, "0%"])),
        ("auto", json!([1, 1, null])),
        ("none", json!([0, 0, null])),
        ("0 0 120px", json!([0, 0, 120])),
        ("30% 1", json!([1, 1, "30%"])),
        ("1 1 0", json!([1, 1, 0])),
        ("content", json!([1, 1, "content"])),
        ("0 1 fit-content", json!([0, 1, "fit-content"])),
        ("1 1 calc(50% - 10px)", json!([1, 1, "calc(50% + -10px)"])),
    ];
    for (value, expected) in cases {
        let read = translated("flex", value);
        let parts = json!([read["flexGrow"], read["flexShrink"], read["flexBasis"]]);
        assert_eq!(parts, expected, "{value}");
    }

    contains(&refused("flex", "1 10px 1"), "is not supported");
    contains(&refused("flex", "-1"), "is not supported");
    contains(&refused("flex-basis", "none"), "is not a basis");
}

#[test]
fn alignments_read_every_place_and_share_the_space() {
    reads(
        "justify-content",
        "justifyContent",
        &[
            ("normal", Value::Null),
            ("space-between", json!("space-between")),
            ("safe center", json!("safe center")),
            ("unsafe flex-end", json!("unsafe flex-end")),
            ("right", json!("right")),
            ("flow-start", json!("flex-start")),
        ],
    );
    reads(
        "align-items",
        "alignItems",
        &[
            ("normal", Value::Null),
            ("first baseline", json!("baseline")),
            ("last baseline", json!("last baseline")),
            ("self-end", json!("self-end")),
            ("anchor-center", json!("anchor-center")),
        ],
    );
    reads(
        "align-self",
        "alignSelf",
        &[("auto", Value::Null), ("normal", json!("stretch"))],
    );
    reads(
        "justify-items",
        "justifyItems",
        &[("legacy", Value::Null), ("legacy left", json!("left"))],
    );
    for (property, value) in [
        ("justify-content", "baseline"),
        ("align-items", "left"),
        ("align-items", "space-between"),
        ("align-content", "self-start"),
        ("align-items", "safe stretch"),
        ("align-items", "auto"),
    ] {
        contains(&refused(property, value), "is not supported");
    }
}

#[test]
fn a_place_shorthand_gives_one_value_to_both_axes_or_one_to_each() {
    assert_eq!(
        translated("place-items", "center"),
        json!({"alignItems": "center", "justifyItems": "center"})
    );
    assert_eq!(
        translated("place-self", "last baseline safe end"),
        json!({"alignSelf": "last baseline", "justifySelf": "safe end"})
    );
    assert_eq!(
        translated("place-content", "space-between start"),
        json!({"alignContent": "space-between", "justifyContent": "start"})
    );
    assert_eq!(
        translated("place-content", "baseline"),
        json!({"alignContent": "baseline", "justifyContent": "start"})
    );
    contains(
        &refused("place-items", "center start end"),
        "is not one or two alignments",
    );
}

#[test]
fn sizes_come_from_the_panel_and_from_the_content() {
    reads(
        "width",
        "width",
        &[
            ("max-content", json!("max-content")),
            ("-webkit-fill-available", json!("stretch")),
            ("fit-content(50%)", json!("fit-content(50%)")),
            ("calc(100% - 2in)", json!("calc(100% + -192px)")),
            ("min(100%, 320px)", json!("min(100%, 320px)")),
            ("calc-size(auto, size * 0.5)", json!("calc-size(auto, 50%)")),
            (
                "calc-size(min-content, size + 10px)",
                json!("calc-size(min-content, calc(100% + 10px))"),
            ),
        ],
    );
    assert_eq!(translated("height", "50%"), json!({"height": "50%"}));
    assert_eq!(
        translated("max-width", "none"),
        json!({"maxWidth": null, "maxWidthPercent": null})
    );
    contains(&refused("width", "none"), "is not a size");
    contains(&refused("width", "-4px"), "is not a size");
    contains(
        &refused("width", "calc-size(auto, size + 10%)"),
        "without a percentage",
    );
}

#[test]
fn margins_are_negative_automatic_or_shares_and_paddings_never_negative() {
    assert_eq!(
        translated("margin", "0 auto"),
        json!({"marginTop": 0, "marginRight": "auto", "marginBottom": 0, "marginLeft": "auto"})
    );
    assert_eq!(translated("margin-left", "-8px"), json!({"marginLeft": -8}));
    assert_eq!(translated("padding-top", "5%"), json!({"paddingTop": "5%"}));
    assert_eq!(
        translated("padding-inline", "1px 2px"),
        json!({"paddingLeft": 1, "paddingRight": 2})
    );
    assert_eq!(
        translated("gap", "normal 10%"),
        json!({"rowGap": null, "columnGap": "10%"})
    );
    contains(&refused("padding", "auto"), "zero or more");
    contains(&refused("padding-left", "-1px"), "zero or more");
    contains(&refused("margin", "1px 2px 3px 4px 5px"), "up to 4");
}

#[test]
fn trimmed_margins_name_their_sides() {
    reads(
        "margin-trim",
        "marginTrim",
        &[
            ("none", Value::Null),
            ("block", json!("block-start block-end")),
            ("inline-end block-start", json!("inline-end block-start")),
        ],
    );
    contains(&refused("margin-trim", "none block"), "is not supported");
}

#[test]
fn overflow_is_said_for_each_axis() {
    assert_eq!(
        translated("overflow", "hidden auto"),
        json!({"overflowX": "hidden", "overflowY": "auto"})
    );
    assert_eq!(
        translated("overflow-block", "overlay"),
        json!({"overflowY": "auto"})
    );
    contains(&refused("overflow", "auto auto auto"), "is not supported");
}

#[test]
fn what_only_a_panel_can_do_is_told_to_the_others() {
    let mut dom = Dom::default();
    let label = dom.classed("label", "t", None);
    let problems = |css: &str| {
        let sheet = format!(".t {{ {css} }}");
        Styling::from_css(&sheet)
            .compute(&dom, label)
            .problems
            .join("\n")
    };
    contains(&problems("overflow: auto"), "put it in a panel");
    contains(
        &problems("content-visibility: hidden"),
        "only a panel has a content",
    );
    assert_eq!(problems("overflow: hidden; contain: paint"), "");
}

#[test]
fn containment_leaves_the_content_out_of_the_size() {
    reads(
        "contain",
        "contain",
        &[
            ("strict", json!("size")),
            ("content", Value::Null),
            ("layout inline-size", json!("inline-size")),
        ],
    );
    contains(&refused("contain", "size size"), "is not supported");
    contains(&refused("contain", "none paint"), "is not supported");
    assert_eq!(
        translated("contain-intrinsic-size", "auto 10px 20px"),
        json!({"containIntrinsicWidth": 10, "containIntrinsicHeight": 20})
    );
    assert_eq!(
        translated("contain-intrinsic-height", "auto none"),
        json!({"containIntrinsicHeight": null})
    );
    contains(
        &refused("contain-intrinsic-width", "auto"),
        "is not a length",
    );
}

#[test]
fn a_ratio_sizes_the_other_side_in_px_and_is_sent_when_neither_is() {
    let mut dom = Dom::default();
    let panel = dom.classed("panel", "t", None);
    let sent_for = |css: &str| styled(&format!(".t {{ aspect-ratio: {css} }}"), &dom, panel);
    let wide = sent_for("16 / 9; width: 320px");
    assert_eq!(
        (&wide["height"], &wide["aspectRatio"]),
        (&json!(180), &Value::Null)
    );
    assert_eq!(sent_for("0.5; height: 100px")["width"], 50);
    assert_eq!(sent_for("auto 2; width: 50%")["aspectRatio"], 2);
    assert_eq!(sent_for("2")["aspectRatio"], 2);
    contains(&refused("aspect-ratio", "wide"), "is not a ratio");
    assert_eq!(explain_declaration("aspect-ratio", "4 / 3 auto"), None);
}

#[test]
fn zoom_scales_every_length_of_an_element_and_of_what_is_in_it() {
    let mut dom = Dom::default();
    let outer = dom.classed("panel", "outer", None);
    let inner = dom.classed("label", "inner", Some(outer));
    let css = ".outer { zoom: 2; padding-top: 3px; width: calc(50% + 4px); opacity: 0.5 } \
        .inner { zoom: 150%; margin-left: 1em; box-shadow: 1px 2px 3px #000; \
        border-top-left-radius: 2px }";
    let above = Styling::from_css(css).compute(&dom, outer);
    let sent = |computed: &ComputedStyle| -> Value {
        serde_json::from_str(&computed.sent().to_json()).unwrap()
    };
    let panel = sent(&above.style);
    assert_eq!(
        (
            &panel["paddingTop"],
            &panel["width"],
            &panel["opacity"],
            &panel["fontSize"]
        ),
        (
            &json!(6),
            &json!("calc(50% + 8px)"),
            &json!(0.5),
            &json!(26)
        )
    );
    let mut within = Styling::from_css(css);
    within.parent = Some(&above.style);
    let label = sent(&within.compute(&dom, inner).style);
    assert_eq!(
        (
            &label["fontSize"],
            &label["marginLeft"],
            &label["boxShadow"][0]["blur"]
        ),
        (&json!(39), &json!(39), &json!(9))
    );
    assert_eq!(label["borderTopLeftRadius"]["x"]["amount"], 6);
    contains(&refused("zoom", "-1"), "is not a zoom");
}

#[test]
fn tables_and_reading_order_keep_their_words() {
    assert_eq!(
        translated("border-spacing", "4px 2px"),
        json!({"borderSpacingX": 4, "borderSpacingY": 2})
    );
    assert_eq!(
        translated("caption-side", "block-end"),
        json!({"captionSide": "bottom"})
    );
    assert_eq!(
        translated("reading-flow", "flex-visual"),
        json!({"readingFlow": "flex-visual"})
    );
    assert_eq!(
        translated("reading-order", "-1"),
        json!({"readingOrder": -1})
    );
    contains(&refused("reading-order", "1.5"), "is not an integer");
}
