//! The CSS properties the engine translates: what each writes, which tags read it, whether it is
//! inherited, and the translator that turns its value into style keys.

mod explain;
mod limits;
pub(crate) mod table;
pub(crate) mod vendor;
pub(crate) mod wide;

use crate::values::keys::engine;
use crate::values::keys::wire;
use crate::values::motion::animation_longhand;
use crate::values::properties::table::PROPERTIES;
use crate::values::translate::box_sides;
use crate::values::translate::color;
use crate::values::translate::keyword;
use crate::values::translate::pair;
use crate::values::translate::pixels;
use crate::values::translate::size;
use crate::values::Translation;
use std::sync::LazyLock;

pub(crate) use explain::cannot_work;
pub use explain::explain_declaration;
pub use explain::unsupported_reason;
pub(crate) use limits::limit_of;

const TEXT_INPUTS: &[&str] = &[
    "text-field",
    "password-field",
    "number-field",
    "text-area",
    "search-field",
];

/// One line of text, which can sit at a side of its box; a text area cannot.
const ALIGNABLE: &[&str] = &[
    "label",
    "link",
    "button",
    "check-box",
    "radio",
    "text-field",
    "password-field",
    "number-field",
    "search-field",
];

const DECORATED: &[&str] = &[
    "link",
    "label",
    "button",
    "check-box",
    "radio",
    "text-field",
    "password-field",
    "number-field",
    "text-area",
    "search-field",
];

/// The components with a box of their own to outline and pad.
const BORDERED: &[&str] = &[
    "panel",
    "button",
    "progress-bar",
    "text-field",
    "password-field",
    "number-field",
    "text-area",
    "search-field",
    "label",
    "link",
    "check-box",
    "switch",
    "radio",
    "combo-box",
    "list",
    "tree",
    "table",
    "scroll-pane",
    "tabs",
    "slider",
    "html-pane",
    "svg-image",
];

/// [`BORDERED`], and a separator, whose line takes the color.
const BORDER_COLORED: &[&str] = &[
    "panel",
    "button",
    "progress-bar",
    "text-field",
    "password-field",
    "number-field",
    "text-area",
    "search-field",
    "label",
    "link",
    "check-box",
    "switch",
    "radio",
    "combo-box",
    "list",
    "tree",
    "table",
    "scroll-pane",
    "tabs",
    "slider",
    "html-pane",
    "svg-image",
    "separator",
];

const SCROLLING: &[&str] = &["scroll-pane", "list", "text-area"];

const PADDING: [&str; 4] = [
    wire::PADDING_TOP,
    wire::PADDING_RIGHT,
    wire::PADDING_BOTTOM,
    wire::PADDING_LEFT,
];

const MARGIN: [&str; 4] = [
    wire::MARGIN_TOP,
    wire::MARGIN_RIGHT,
    wire::MARGIN_BOTTOM,
    wire::MARGIN_LEFT,
];

const ANIMATION_KEYS: &[&str] = &[
    engine::ANIMATION_NAME,
    wire::ANIMATION_DURATION,
    wire::ANIMATION_DELAY,
    wire::ANIMATION_EASING,
    wire::ANIMATION_ITERATIONS,
    wire::ANIMATION_DIRECTION,
    wire::ANIMATION_FILL,
];

/// How a property's value becomes style keys.
#[derive(Debug, Clone, Copy)]
pub(crate) enum Translator {
    Keyword(&'static [&'static str], &'static str),
    Aligned(&'static [&'static str], &'static str),
    Pixels(&'static str),
    Box([&'static str; 4]),
    Pair([&'static str; 2]),
    Size(&'static str, Option<&'static str>),
    Color(&'static str),
    Longhand(&'static str),
    Function(fn(&str) -> Translation),
}

/// What the engine knows of one CSS property.
#[derive(Debug, Clone, Copy)]
pub struct Property {
    /// The style keys it writes.
    pub keys: &'static [&'static str],
    /// The tags that read it; `None` for every tag.
    pub applies_to: Option<&'static [&'static str]>,
    /// Whether a child takes its value from its parent.
    pub is_inherited: bool,
    translator: Translator,
}

impl Property {
    /// Translates a value (with `var()` and the functions already worked out) to style keys.
    pub fn translate(&self, value: &str) -> Translation {
        match self.translator {
            Translator::Keyword(list, key) => keyword(list, key, value, false),
            Translator::Aligned(list, key) => keyword(list, key, value, true),
            Translator::Pixels(key) => pixels(key, value),
            Translator::Box(keys) => box_sides(&keys, value),
            Translator::Pair(keys) => pair(keys, value),
            Translator::Size(key, percent_key) => size(key, percent_key, value),
            Translator::Color(key) => color(key, value),
            Translator::Longhand(key) => animation_longhand(key, value),
            Translator::Function(translate) => translate(value),
        }
    }
}

const fn plain(keys: &'static [&'static str], translator: Translator) -> Property {
    Property {
        keys,
        applies_to: None,
        is_inherited: false,
        translator,
    }
}

const fn inherited(keys: &'static [&'static str], translator: Translator) -> Property {
    Property {
        keys,
        applies_to: None,
        is_inherited: true,
        translator,
    }
}

const fn on(
    tags: &'static [&'static str],
    keys: &'static [&'static str],
    translator: Translator,
) -> Property {
    Property {
        keys,
        applies_to: Some(tags),
        is_inherited: false,
        translator,
    }
}

static INHERITED_KEYS: LazyLock<Vec<&'static str>> = LazyLock::new(|| {
    PROPERTIES
        .values()
        .filter(|property| property.is_inherited)
        .flat_map(|property| property.keys.iter().copied())
        .collect()
});

/// The property of a name (lower case), `None` for one the engine does not translate.
pub fn property_of(name: &str) -> Option<&'static Property> {
    PROPERTIES.get(name)
}

/// Every style key an element with this tag reads: what `all` decides.
pub(crate) fn keys_read_by(tag: &str) -> Vec<&'static str> {
    let mut keys: Vec<&'static str> = PROPERTIES
        .iter()
        .filter(|(name, property)| {
            let is_read = property.applies_to.is_none_or(|tags| tags.contains(&tag));
            is_read && limit_of(name, tag).is_none()
        })
        .flat_map(|(_, property)| property.keys.iter().copied())
        .filter(|key| *key != wire::CONTENT)
        .collect();
    keys.sort_unstable();
    keys.dedup();
    keys
}

/// Whether a style key passes from a parent to its children.
pub(crate) fn is_inherited_key(key: &str) -> bool {
    INHERITED_KEYS.contains(&key)
}

/// Whether the engine reads a key itself and never sends it.
pub(crate) fn is_engine_key(key: &str) -> bool {
    engine::ALL.contains(&key)
}
