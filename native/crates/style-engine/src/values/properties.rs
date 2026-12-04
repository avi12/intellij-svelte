//! The CSS properties the engine translates: what each writes, which tags read it, whether it is
//! inherited, and the translator that turns its value into style keys.

use std::collections::HashMap;
use std::sync::LazyLock;

use crate::values::evaluate::evaluate_value;
use crate::values::keys::{engine, wire};
use crate::values::motion::{animation, animation_longhand, transition};
use crate::values::translate::{
    align_self, aspect_ratio, border, box_sides, color, container, container_name, container_type,
    cursor, flex_grow, font_family, font_weight, grid_columns, keyword, pair, pixels,
    scrollbar_color, size, text_decoration, ALIGNS, DIRECTIONS, DISPLAYS, FONT_STYLES, JUSTIFIES,
    SCROLLBAR_WIDTHS,
};
use crate::values::Translation;

const TEXT_INPUTS: &[&str] = &["text-field", "password-field", "number-field", "text-area"];
const BORDERED: &[&str] = &[
    "panel",
    "button",
    "progress-bar",
    "text-field",
    "password-field",
    "number-field",
    "text-area",
];
const BORDER_COLORED: &[&str] = &[
    "panel",
    "button",
    "progress-bar",
    "text-field",
    "password-field",
    "number-field",
    "text-area",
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
const UNSUPPORTED: [&str; 12] = [
    "position",
    "inset",
    "inset-inline",
    "inset-inline-start",
    "inset-inline-end",
    "inset-block",
    "inset-block-start",
    "inset-block-end",
    "top",
    "right",
    "bottom",
    "left",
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

macro_rules! sized {
    ($key:expr) => {
        plain(&[$key], Translator::Size($key, None))
    };
    ($key:expr, $percent:expr) => {
        plain(&[$key, $percent], Translator::Size($key, Some($percent)))
    };
}

macro_rules! side {
    ($key:expr) => {
        plain(&[$key], Translator::Pixels($key))
    };
}

macro_rules! longhand {
    ($key:expr) => {
        plain(&[$key], Translator::Longhand($key))
    };
}

static PROPERTIES: LazyLock<HashMap<&'static str, Property>> = LazyLock::new(|| {
    use Translator::{Aligned, Color, Function, Keyword, Pixels};
    HashMap::from([
        (
            "display",
            plain(&[wire::DISPLAY], Keyword(DISPLAYS, wire::DISPLAY)),
        ),
        (
            "flex-direction",
            plain(
                &[wire::FLEX_DIRECTION],
                Keyword(DIRECTIONS, wire::FLEX_DIRECTION),
            ),
        ),
        ("flex-grow", plain(&[wire::FLEX_GROW], Function(flex_grow))),
        ("flex", plain(&[wire::FLEX_GROW], Function(flex_grow))),
        (
            "gap",
            plain(
                &[wire::ROW_GAP, wire::COLUMN_GAP],
                Translator::Pair([wire::ROW_GAP, wire::COLUMN_GAP]),
            ),
        ),
        ("row-gap", plain(&[wire::ROW_GAP], Pixels(wire::ROW_GAP))),
        (
            "column-gap",
            plain(&[wire::COLUMN_GAP], Pixels(wire::COLUMN_GAP)),
        ),
        (
            "grid-template-columns",
            plain(&[wire::GRID_COLUMNS], Function(grid_columns)),
        ),
        (
            "align-items",
            plain(&[wire::ALIGN_ITEMS], Aligned(ALIGNS, wire::ALIGN_ITEMS)),
        ),
        (
            "align-self",
            plain(&[wire::ALIGN_SELF], Function(align_self)),
        ),
        (
            "justify-content",
            plain(
                &[wire::JUSTIFY_CONTENT],
                Aligned(JUSTIFIES, wire::JUSTIFY_CONTENT),
            ),
        ),
        ("padding", plain(&PADDING, Translator::Box(PADDING))),
        ("padding-top", side!(wire::PADDING_TOP)),
        ("padding-right", side!(wire::PADDING_RIGHT)),
        ("padding-bottom", side!(wire::PADDING_BOTTOM)),
        ("padding-left", side!(wire::PADDING_LEFT)),
        ("margin", plain(&MARGIN, Translator::Box(MARGIN))),
        ("margin-top", side!(wire::MARGIN_TOP)),
        ("margin-right", side!(wire::MARGIN_RIGHT)),
        ("margin-bottom", side!(wire::MARGIN_BOTTOM)),
        ("margin-left", side!(wire::MARGIN_LEFT)),
        (
            "padding-inline",
            plain(
                &[wire::PADDING_LEFT, wire::PADDING_RIGHT],
                Translator::Pair([wire::PADDING_LEFT, wire::PADDING_RIGHT]),
            ),
        ),
        (
            "padding-block",
            plain(
                &[wire::PADDING_TOP, wire::PADDING_BOTTOM],
                Translator::Pair([wire::PADDING_TOP, wire::PADDING_BOTTOM]),
            ),
        ),
        ("padding-inline-start", side!(wire::PADDING_LEFT)),
        ("padding-inline-end", side!(wire::PADDING_RIGHT)),
        ("padding-block-start", side!(wire::PADDING_TOP)),
        ("padding-block-end", side!(wire::PADDING_BOTTOM)),
        (
            "margin-inline",
            plain(
                &[wire::MARGIN_LEFT, wire::MARGIN_RIGHT],
                Translator::Pair([wire::MARGIN_LEFT, wire::MARGIN_RIGHT]),
            ),
        ),
        (
            "margin-block",
            plain(
                &[wire::MARGIN_TOP, wire::MARGIN_BOTTOM],
                Translator::Pair([wire::MARGIN_TOP, wire::MARGIN_BOTTOM]),
            ),
        ),
        ("margin-inline-start", side!(wire::MARGIN_LEFT)),
        ("margin-inline-end", side!(wire::MARGIN_RIGHT)),
        ("margin-block-start", side!(wire::MARGIN_TOP)),
        ("margin-block-end", side!(wire::MARGIN_BOTTOM)),
        ("inline-size", sized!(wire::WIDTH, wire::WIDTH_PERCENT)),
        ("block-size", sized!(wire::HEIGHT)),
        (
            "min-inline-size",
            sized!(wire::MIN_WIDTH, wire::MIN_WIDTH_PERCENT),
        ),
        ("min-block-size", sized!(wire::MIN_HEIGHT)),
        (
            "max-inline-size",
            sized!(wire::MAX_WIDTH, wire::MAX_WIDTH_PERCENT),
        ),
        ("max-block-size", sized!(wire::MAX_HEIGHT)),
        ("width", sized!(wire::WIDTH, wire::WIDTH_PERCENT)),
        ("height", sized!(wire::HEIGHT)),
        (
            "min-width",
            sized!(wire::MIN_WIDTH, wire::MIN_WIDTH_PERCENT),
        ),
        ("min-height", sized!(wire::MIN_HEIGHT)),
        (
            "max-width",
            sized!(wire::MAX_WIDTH, wire::MAX_WIDTH_PERCENT),
        ),
        ("max-height", sized!(wire::MAX_HEIGHT)),
        ("color", inherited(&[wire::COLOR], Color(wire::COLOR))),
        (
            "background-color",
            plain(&[wire::BACKGROUND_COLOR], Color(wire::BACKGROUND_COLOR)),
        ),
        (
            "font-weight",
            inherited(&[wire::FONT_WEIGHT], Function(font_weight)),
        ),
        (
            "font-size",
            inherited(&[wire::FONT_SIZE], Pixels(wire::FONT_SIZE)),
        ),
        (
            "font-style",
            inherited(&[wire::FONT_STYLE], Keyword(FONT_STYLES, wire::FONT_STYLE)),
        ),
        (
            "font-family",
            inherited(&[wire::FONT_FAMILY], Function(font_family)),
        ),
        (
            "border",
            on(
                BORDERED,
                &[wire::BORDER_WIDTH, wire::BORDER_COLOR],
                Function(border),
            ),
        ),
        (
            "border-width",
            on(BORDERED, &[wire::BORDER_WIDTH], Pixels(wire::BORDER_WIDTH)),
        ),
        (
            "border-color",
            on(
                BORDER_COLORED,
                &[wire::BORDER_COLOR],
                Color(wire::BORDER_COLOR),
            ),
        ),
        (
            "border-radius",
            on(
                BORDERED,
                &[wire::BORDER_RADIUS],
                Pixels(wire::BORDER_RADIUS),
            ),
        ),
        (
            "accent-color",
            on(
                &["progress-bar", "check-box", "combo-box"],
                &[wire::ACCENT_COLOR],
                Color(wire::ACCENT_COLOR),
            ),
        ),
        (
            "caret-color",
            on(TEXT_INPUTS, &[wire::CARET_COLOR], Color(wire::CARET_COLOR)),
        ),
        (
            "scrollbar-color",
            on(
                SCROLLING,
                &[wire::SCROLLBAR_THUMB, wire::SCROLLBAR_TRACK],
                Function(scrollbar_color),
            ),
        ),
        (
            "scrollbar-width",
            on(
                SCROLLING,
                &[wire::SCROLLBAR_WIDTH],
                Keyword(SCROLLBAR_WIDTHS, wire::SCROLLBAR_WIDTH),
            ),
        ),
        (
            "transition",
            plain(&[wire::TRANSITIONS], Function(transition)),
        ),
        ("animation", plain(ANIMATION_KEYS, Function(animation))),
        ("animation-name", longhand!(engine::ANIMATION_NAME)),
        ("animation-duration", longhand!(wire::ANIMATION_DURATION)),
        ("animation-delay", longhand!(wire::ANIMATION_DELAY)),
        (
            "animation-timing-function",
            longhand!(wire::ANIMATION_EASING),
        ),
        (
            "animation-iteration-count",
            longhand!(wire::ANIMATION_ITERATIONS),
        ),
        ("animation-direction", longhand!(wire::ANIMATION_DIRECTION)),
        ("animation-fill-mode", longhand!(wire::ANIMATION_FILL)),
        (
            "container-type",
            plain(&[engine::CONTAINER_TYPE], Function(container_type)),
        ),
        (
            "container-name",
            plain(&[engine::CONTAINER_NAME], Function(container_name)),
        ),
        (
            "container",
            plain(
                &[engine::CONTAINER_NAME, engine::CONTAINER_TYPE],
                Function(container),
            ),
        ),
        (
            "aspect-ratio",
            plain(&[engine::ASPECT_RATIO], Function(aspect_ratio)),
        ),
        (
            "text-decoration",
            on(
                &["link", "label"],
                &[wire::TEXT_DECORATION],
                Function(text_decoration),
            ),
        ),
        ("cursor", inherited(&[wire::CURSOR], Function(cursor))),
    ])
});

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

/// Whether a style key passes from a parent to its children.
pub(crate) fn is_inherited_key(key: &str) -> bool {
    INHERITED_KEYS.contains(&key)
}

/// Whether the engine reads a key itself and never sends it.
pub(crate) fn is_engine_key(key: &str) -> bool {
    engine::ALL.contains(&key)
}

/// Why a property does nothing: an offset there is nothing to apply to, or one the engine does not know.
pub fn unsupported_reason(property: &str) -> String {
    if UNSUPPORTED.contains(&property) {
        return format!(
            "the property \"{property}\" does nothing here: the layout has no positioned elements, so there is nothing to offset (use margin, padding or a flex panel)"
        );
    }

    format!(
        "the property \"{property}\" is not supported (the README lists the supported properties)"
    )
}

/// Why a declaration does nothing, read without an element: `None` when it may work.
pub fn explain_declaration(property: &str, value: &str) -> Option<String> {
    if property.starts_with("--") {
        return None;
    }

    let Some(definition) = property_of(property) else {
        return Some(unsupported_reason(property));
    };
    if value.contains("var(") {
        return None;
    }

    definition.translate(&evaluate_value(value, false)).err()
}
