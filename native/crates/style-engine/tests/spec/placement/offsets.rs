//! Positioned elements: how, by how much and on top of what.

use serde_json::json;

use crate::support::contains;
use crate::support::refused;
use crate::support::translated;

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
    contains(&refused("order", "1.5"), "not an integer");
    assert_eq!(
        translated("flex-flow", "column wrap"),
        json!({"flexDirection": "column", "flexWrap": "wrap"})
    );
}

#[test]
fn every_position_is_sent() {
    for position in ["static", "relative", "absolute", "fixed", "sticky"] {
        assert_eq!(
            translated("position", position),
            json!({ "position": position })
        );
    }

    contains(&refused("position", "floating"), "fixed, sticky");
}
