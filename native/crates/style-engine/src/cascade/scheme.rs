//! `color-scheme`: an element drawn in the other of the IDE's two themes, whichever that has now.
//! `light-dark()`, the system colors and `currentcolor` read that theme, and a native control with
//! no color of its own takes the ones it has there.

use std::borrow::Cow;
use std::sync::Arc;

use crate::cascade::matching::Match;
use crate::cascade::Input;
use crate::environment::Environment;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire as keys;
use crate::values::SystemColors;

const PROPERTY: &str = "color-scheme";
const EVERY_PROPERTY: &str = "all";
const LIGHT: &str = "light";
const DARK: &str = "dark";

const OUTLINE_WIDTH: f64 = 1.0;
const OUTLINE_RADIUS: f64 = 4.0;

/// Style keys, each with the system color it takes.
type Colors = &'static [(&'static str, &'static str)];

const TEXT: Colors = &[(keys::COLOR, "canvastext")];

const FIELD: Colors = &[
    (keys::COLOR, "fieldtext"),
    (keys::BACKGROUND_COLOR, "field"),
    (keys::BORDER_COLOR, "buttonborder"),
    (keys::CARET_COLOR, "fieldtext"),
];

/// Tags, the colors they have when their theme is not the IDE's, and whether they have an outline.
type Look = (&'static [&'static str], Colors, bool);

const LOOKS: [Look; 7] = [
    (
        &["label", "check-box", "radio", "switch", "html-pane"],
        TEXT,
        false,
    ),
    (&["link"], &[(keys::COLOR, "linktext")], false),
    (
        &["button"],
        &[
            (keys::COLOR, "buttontext"),
            (keys::BACKGROUND_COLOR, "buttonface"),
            (keys::BORDER_COLOR, "buttonborder"),
        ],
        true,
    ),
    (
        &[
            "text-field",
            "password-field",
            "number-field",
            "text-area",
            "search-field",
        ],
        FIELD,
        true,
    ),
    (
        &["list", "tree", "table", "combo-box"],
        &[
            (keys::COLOR, "fieldtext"),
            (keys::BACKGROUND_COLOR, "field"),
        ],
        false,
    ),
    (
        &["progress-bar"],
        &[(keys::BACKGROUND_COLOR, "buttonborder")],
        false,
    ),
    (
        &["separator"],
        &[(keys::BORDER_COLOR, "buttonborder")],
        false,
    ),
];

/// What an element asks of its environment: the IDE's own, or one of the other theme when its
/// `color-scheme` asks for it. `read` works the declarations out, for one that has its own.
pub(crate) fn environment_of<'a>(
    input: &Input<'a>,
    matches: &[Match<'_>],
    read: impl FnOnce() -> JsObject,
) -> Cow<'a, Environment> {
    let has_own = matches.iter().any(|found| {
        let property = found.declaration.property.as_str();
        found.part.is_none() && (property == PROPERTY || property == EVERY_PROPERTY)
    });
    let own = has_own.then(read);
    let style = own.as_ref().or(input.parent.map(|parent| &parent.wire));
    let is_dark = match style.and_then(|wire| wire.get(keys::COLOR_SCHEME)) {
        Some(WireValue::Text(scheme)) if scheme == DARK => true,
        Some(WireValue::Text(scheme)) if scheme == LIGHT => false,
        _ => return Cow::Borrowed(input.environment),
    };
    let is_the_ides = is_dark == input.environment.is_dark;
    if is_the_ides {
        return Cow::Borrowed(input.environment);
    }

    // What the host says of the system colors is true of its own theme alone
    Cow::Owned(Environment {
        is_dark,
        system_colors: Arc::new(SystemColors::default()),
        ..input.environment.clone()
    })
}

/// Gives a control the colors it has in the theme of `drawn`, where its style names none.
pub(crate) fn dress(wire: &mut JsObject, tag: &str, drawn: &Environment) {
    let Some((_, colors, is_outlined)) = LOOKS.iter().find(|(tags, ..)| tags.contains(&tag)) else {
        return;
    };
    for (key, name) in *colors {
        let color = drawn.system_colors.color(name, drawn.is_dark);
        if let Some(color) = color.filter(|_| wire.get(key).is_none()) {
            wire.insert(*key, WireValue::Text(color.to_owned()));
        }
    }

    if !is_outlined {
        return;
    }

    for (key, amount) in [
        (keys::BORDER_WIDTH, OUTLINE_WIDTH),
        (keys::BORDER_RADIUS, OUTLINE_RADIUS),
    ] {
        if wire.get(key).is_none() {
            wire.insert(key, WireValue::Number(amount));
        }
    }
}
