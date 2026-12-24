//! `text-decoration` of the text below an element: not inherited, but drawn under everything in it.

use crate::cascade::Input;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire;

/// What has a box of its own in the line it stands in, which a line of the text around it leaves alone.
const APART: &[&str] = &[
    "button",
    "switch",
    "combo-box",
    "text-field",
    "password-field",
    "number-field",
    "search-field",
    "text-area",
];
const OUT_OF_FLOW: &[&str] = &["absolute", "fixed"];
const NONE: &str = "none";

fn lines_of(style: &JsObject) -> Vec<&str> {
    match style.get(wire::TEXT_DECORATION) {
        Some(WireValue::Text(lines)) => lines.split(' ').filter(|line| *line != NONE).collect(),
        _ => Vec::new(),
    }
}

/// Draws the lines of the element above under the text of this one too. The look of a line that the element
/// has itself is its own; one that comes from above looks as it does there, in the color of the text there.
pub(crate) fn take_lines(style: &mut JsObject, input: &Input<'_>) {
    let Some(above) = input.parent.map(|parent| &parent.wire) else {
        return;
    };

    let position = style.get(wire::POSITION);
    let is_out_of_flow =
        matches!(position, Some(WireValue::Text(word)) if OUT_OF_FLOW.contains(&word.as_str()));
    let passed = lines_of(above);
    let is_apart = input
        .tree
        .tag(input.id)
        .is_some_and(|tag| APART.contains(&tag));
    let is_left_alone = passed.is_empty() || is_out_of_flow || is_apart;
    if is_left_alone {
        return;
    }

    let own = lines_of(style);
    let mut lines = own.clone();
    lines.extend(passed.iter().filter(|line| !own.contains(line)));
    let written = lines.join(" ");
    let has_own = !own.is_empty();
    if !has_own {
        let color = above
            .get(wire::TEXT_DECORATION_COLOR)
            .or_else(|| above.get(wire::COLOR));
        let looks = [
            (
                wire::TEXT_DECORATION_STYLE,
                above.get(wire::TEXT_DECORATION_STYLE),
            ),
            (wire::TEXT_DECORATION_COLOR, color),
            (
                wire::TEXT_DECORATION_THICKNESS,
                above.get(wire::TEXT_DECORATION_THICKNESS),
            ),
        ];
        for (key, look) in looks {
            match look {
                Some(look) => style.insert(key, look.clone()),
                None => {
                    style.remove(key);
                }
            }
        }
    }

    style.insert(wire::TEXT_DECORATION, WireValue::Text(written));
}
