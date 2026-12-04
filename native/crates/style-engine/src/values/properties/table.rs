//! Every property the engine reads, and what translates it.

use crate::values::keys::engine;
use crate::values::keys::wire;
use crate::values::motion::animation;
use crate::values::motion::transition;
use crate::values::properties::inherited;
use crate::values::properties::on;
use crate::values::properties::plain;
use crate::values::properties::Property;
use crate::values::properties::Translator;
use crate::values::properties::ANIMATION_KEYS;
use crate::values::properties::BORDERED;
use crate::values::properties::BORDER_COLORED;
use crate::values::properties::MARGIN;
use crate::values::properties::PADDING;
use crate::values::properties::SCROLLING;
use crate::values::properties::TEXT_INPUTS;
use crate::values::translate::align_self;
use crate::values::translate::aspect_ratio;
use crate::values::translate::border;
use crate::values::translate::container;
use crate::values::translate::container_name;
use crate::values::translate::container_type;
use crate::values::translate::cursor;
use crate::values::translate::flex_grow;
use crate::values::translate::font_family;
use crate::values::translate::font_weight;
use crate::values::translate::grid_columns;
use crate::values::translate::scrollbar_color;
use crate::values::translate::text_decoration;
use crate::values::translate::ALIGNS;
use crate::values::translate::DIRECTIONS;
use crate::values::translate::DISPLAYS;
use crate::values::translate::FONT_STYLES;
use crate::values::translate::JUSTIFIES;
use crate::values::translate::SCROLLBAR_WIDTHS;
use std::collections::HashMap;
use std::sync::LazyLock;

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

pub(crate) static PROPERTIES: LazyLock<HashMap<&'static str, Property>> = LazyLock::new(|| {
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
