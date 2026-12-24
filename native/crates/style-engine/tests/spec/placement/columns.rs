//! Multi-column panels and floats.

use serde_json::json;

use crate::support::contains;
use crate::support::refused;
use crate::support::translated;

#[test]
fn columns_take_a_width_a_count_and_a_height() {
    assert_eq!(
        translated("columns", "3 200px"),
        json!({"columnWidth": 200, "columnCount": 3, "columnHeight": null})
    );
    assert_eq!(
        translated("columns", "auto 2 / 100px"),
        json!({"columnWidth": null, "columnCount": 2, "columnHeight": 100})
    );
    assert_eq!(
        translated("columns", "auto"),
        json!({"columnWidth": null, "columnCount": null, "columnHeight": null})
    );
    assert_eq!(
        translated("column-count", "auto"),
        json!({"columnCount": null})
    );
    assert_eq!(
        translated("column-width", "10px"),
        json!({"columnWidth": 10})
    );
    contains(&refused("columns", "2 3"), "is not a column width");
    contains(&refused("column-count", "0"), "a whole number above 0");
    contains(&refused("column-width", "50%"), "a length of 0 or more");
}

#[test]
fn what_columns_do_without_being_told_is_left_out() {
    assert_eq!(
        translated("column-fill", "balance"),
        json!({"columnFill": null})
    );
    assert_eq!(
        translated("column-fill", "auto"),
        json!({"columnFill": "auto"})
    );
    assert_eq!(
        translated("column-span", "all"),
        json!({"columnSpan": "all"})
    );
    assert_eq!(
        translated("column-wrap", "wrap"),
        json!({"columnWrap": "wrap"})
    );
    contains(&refused("column-span", "2"), "(supported: none, all)");
}

#[test]
fn floats_name_a_side() {
    assert_eq!(translated("float", "Right"), json!({"float": "right"}));
    assert_eq!(translated("float", "none"), json!({"float": null}));
    assert_eq!(translated("clear", "both"), json!({"clear": "both"}));
    contains(&refused("float", "center"), "is not supported");
}

#[test]
fn a_float_has_an_outline() {
    assert_eq!(
        translated("shape-outside", "margin-box"),
        json!({"shapeOutside": {"box": "margin-box"}})
    );
    assert_eq!(
        translated("shape-outside", "none"),
        json!({"shapeOutside": null})
    );
    let disk = translated("shape-outside", "circle(50%) border-box");
    assert_eq!(disk["shapeOutside"]["shape"]["kind"], "circle");
    assert_eq!(disk["shapeOutside"]["box"], "border-box");
    let fade = translated("shape-outside", "linear-gradient(black, transparent)");
    assert_eq!(fade["shapeOutside"]["image"]["kind"], "linear");
    assert_eq!(
        translated("shape-margin", "10%"),
        json!({"shapeMargin": "10%"})
    );
    assert_eq!(
        translated("shape-image-threshold", "150%"),
        json!({"shapeImageThreshold": 1})
    );
    contains(
        &refused("shape-outside", "round"),
        "a shape such as circle()",
    );
    contains(&refused("shape-margin", "-1px"), "of 0 or more");
}
