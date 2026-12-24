//! The sides a property names by the way text runs (`margin-inline-start`), which are the other ones
//! where it runs from right to left.

use crate::javascript::object::JsObject;

const LEFT: &str = "Left";
const RIGHT: &str = "Right";
const CORNERS: [&str; 4] = ["-start-start-", "-start-end-", "-end-start-", "-end-end-"];

/// Whether the property names a side, or a corner, by the way text runs.
fn is_logical(property: &str) -> bool {
    property.contains("-inline") || CORNERS.iter().any(|corner| property.contains(corner))
}

fn mirrored(key: &str) -> String {
    match key {
        "left" => "right".to_owned(),
        "right" => "left".to_owned(),
        _ if key.contains(LEFT) => key.replace(LEFT, RIGHT),
        _ => key.replace(RIGHT, LEFT),
    }
}

/// The keys `property` writes on an element whose text runs from right to left: the engine reads a
/// logical property as if it ran the other way.
pub(crate) fn turned(property: &str, keys: JsObject) -> JsObject {
    if !is_logical(property) {
        return keys;
    }

    let mut out = JsObject::new();
    for (key, value) in keys.iter() {
        out.insert(mirrored(key), value.clone());
    }

    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::javascript::object::WireValue;

    fn names(property: &str, keys: &[&'static str]) -> Vec<String> {
        let mut written = JsObject::new();
        for key in keys {
            written.insert(*key, WireValue::Number(1.0));
        }

        turned(property, written)
            .iter()
            .map(|(key, _)| key.to_string())
            .collect()
    }

    #[test]
    fn a_logical_property_writes_the_other_side() {
        let cases: [(&str, &[&'static str], &[&str]); 5] = [
            (
                "margin-inline",
                &["marginLeft", "marginRight"],
                &["marginRight", "marginLeft"],
            ),
            ("inset-inline-start", &["left"], &["right"]),
            (
                "border-start-start-radius",
                &["borderTopLeftRadius"],
                &["borderTopRightRadius"],
            ),
            ("padding-left", &["paddingLeft"], &["paddingLeft"]),
            ("inline-size", &["width"], &["width"]),
        ];
        for (property, keys, expected) in cases {
            assert_eq!(names(property, keys), expected, "{property}");
        }
    }
}
