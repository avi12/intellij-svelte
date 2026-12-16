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
use crate::values::properties::ALIGNABLE;
use crate::values::properties::ANIMATION_KEYS;
use crate::values::properties::BORDERED;
use crate::values::properties::BORDER_COLORED;
use crate::values::properties::DECORATED;
use crate::values::properties::MARGIN;
use crate::values::properties::PADDING;
use crate::values::properties::SCROLLING;
use crate::values::properties::TEXT_INPUTS;
use crate::values::translate::align_self;
use crate::values::translate::aspect_ratio;
use crate::values::translate::background;
use crate::values::translate::background_image;
use crate::values::translate::background_position;
use crate::values::translate::background_repeat;
use crate::values::translate::background_size;
use crate::values::translate::border;
use crate::values::translate::border_block;
use crate::values::translate::border_bottom;
use crate::values::translate::border_inline;
use crate::values::translate::border_left;
use crate::values::translate::border_right;
use crate::values::translate::border_top;
use crate::values::translate::box_shadow;
use crate::values::translate::container;
use crate::values::translate::container_name;
use crate::values::translate::container_type;
use crate::values::translate::content;
use crate::values::translate::cursor;
use crate::values::translate::filter;
use crate::values::translate::flex_flow;
use crate::values::translate::flex_wrap;
use crate::values::translate::font;
use crate::values::translate::font_family;
use crate::values::translate::font_weight;
use crate::values::translate::grid_area;
use crate::values::translate::grid_columns;
use crate::values::translate::grid_rows;
use crate::values::translate::grid_template_areas;
use crate::values::translate::inset;
use crate::values::translate::inset_block;
use crate::values::translate::inset_inline;
use crate::values::translate::letter_spacing;
use crate::values::translate::line_height;
use crate::values::translate::offset;
use crate::values::translate::opacity;
use crate::values::translate::order;
use crate::values::translate::outline;
use crate::values::translate::outline_offset;
use crate::values::translate::outline_style;
use crate::values::translate::overflow;
use crate::values::translate::overflow_x;
use crate::values::translate::overflow_y;
use crate::values::translate::position;
use crate::values::translate::rotate;
use crate::values::translate::scale;
use crate::values::translate::scrollbar_color;
use crate::values::translate::text_decoration;
use crate::values::translate::text_indent;
use crate::values::translate::text_shadow;
use crate::values::translate::text_transform;
use crate::values::translate::transform;
use crate::values::translate::transform_origin;
use crate::values::translate::translate;
use crate::values::translate::word_spacing;
use crate::values::translate::z_index;
use crate::values::translate::ALIGNS;
use crate::values::translate::DIRECTIONS;
use crate::values::translate::DISPLAYS;
use crate::values::translate::FONT_STYLES;
use crate::values::translate::JUSTIFIES;
use crate::values::translate::SCROLLBAR_WIDTHS;
use crate::values::translate::TEXT_ALIGNS;
use crate::values::translate::WHITE_SPACES;
use crate::values::translate::{flex, flex_grow, flex_shrink};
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

const OFFSET_KEYS: [&str; 4] = [wire::TOP, wire::RIGHT, wire::BOTTOM, wire::LEFT];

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
        (
            "flex-shrink",
            plain(&[wire::FLEX_SHRINK], Function(flex_shrink)),
        ),
        (
            "flex",
            plain(&[wire::FLEX_GROW, wire::FLEX_SHRINK], Function(flex)),
        ),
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
            "grid-template-rows",
            plain(&[wire::GRID_ROWS], Function(grid_rows)),
        ),
        (
            "grid-template-areas",
            plain(&[wire::GRID_AREAS], Function(grid_template_areas)),
        ),
        ("grid-area", plain(&[wire::GRID_AREA], Function(grid_area))),
        ("flex-wrap", plain(&[wire::FLEX_WRAP], Function(flex_wrap))),
        (
            "flex-flow",
            plain(
                &[wire::FLEX_DIRECTION, wire::FLEX_WRAP],
                Function(flex_flow),
            ),
        ),
        ("order", plain(&[wire::ORDER], Function(order))),
        ("z-index", plain(&[wire::Z_INDEX], Function(z_index))),
        ("position", plain(&[wire::POSITION], Function(position))),
        ("inset", plain(&OFFSET_KEYS, Function(inset))),
        (
            "inset-inline",
            plain(&[wire::LEFT, wire::RIGHT], Function(inset_inline)),
        ),
        (
            "inset-block",
            plain(&[wire::TOP, wire::BOTTOM], Function(inset_block)),
        ),
        (
            "top",
            plain(&[wire::TOP], Function(|value| offset(wire::TOP, value))),
        ),
        (
            "right",
            plain(&[wire::RIGHT], Function(|value| offset(wire::RIGHT, value))),
        ),
        (
            "bottom",
            plain(
                &[wire::BOTTOM],
                Function(|value| offset(wire::BOTTOM, value)),
            ),
        ),
        (
            "left",
            plain(&[wire::LEFT], Function(|value| offset(wire::LEFT, value))),
        ),
        (
            "inset-inline-start",
            plain(&[wire::LEFT], Function(|value| offset(wire::LEFT, value))),
        ),
        (
            "inset-inline-end",
            plain(&[wire::RIGHT], Function(|value| offset(wire::RIGHT, value))),
        ),
        (
            "inset-block-start",
            plain(&[wire::TOP], Function(|value| offset(wire::TOP, value))),
        ),
        (
            "inset-block-end",
            plain(
                &[wire::BOTTOM],
                Function(|value| offset(wire::BOTTOM, value)),
            ),
        ),
        ("overflow", plain(&[], Function(overflow))),
        ("overflow-x", plain(&[], Function(overflow_x))),
        ("overflow-y", plain(&[], Function(overflow_y))),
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
            "background",
            plain(
                &[
                    wire::BACKGROUND_COLOR,
                    wire::BACKGROUND_IMAGE,
                    wire::BACKGROUND_POSITION,
                    wire::BACKGROUND_SIZE,
                    wire::BACKGROUND_REPEAT,
                ],
                Function(background),
            ),
        ),
        (
            "background-image",
            plain(&[wire::BACKGROUND_IMAGE], Function(background_image)),
        ),
        (
            "background-size",
            plain(&[wire::BACKGROUND_SIZE], Function(background_size)),
        ),
        (
            "background-position",
            plain(&[wire::BACKGROUND_POSITION], Function(background_position)),
        ),
        (
            "background-repeat",
            plain(&[wire::BACKGROUND_REPEAT], Function(background_repeat)),
        ),
        ("transform", plain(&[wire::TRANSFORM], Function(transform))),
        ("translate", plain(&[wire::TRANSLATE], Function(translate))),
        ("rotate", plain(&[wire::ROTATE], Function(rotate))),
        ("scale", plain(&[wire::SCALE], Function(scale))),
        (
            "transform-origin",
            plain(&[wire::TRANSFORM_ORIGIN], Function(transform_origin)),
        ),
        ("filter", plain(&[wire::FILTER], Function(filter))),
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
            "font",
            inherited(
                &[
                    wire::FONT_STYLE,
                    wire::FONT_WEIGHT,
                    wire::FONT_SIZE,
                    wire::FONT_FAMILY,
                    wire::LINE_HEIGHT,
                    wire::LINE_HEIGHT_RATIO,
                ],
                Function(font),
            ),
        ),
        (
            "letter-spacing",
            inherited(&[wire::LETTER_SPACING], Function(letter_spacing)),
        ),
        (
            "line-height",
            inherited(
                &[wire::LINE_HEIGHT, wire::LINE_HEIGHT_RATIO],
                Function(line_height),
            ),
        ),
        ("opacity", plain(&[wire::OPACITY], Function(opacity))),
        (
            "text-transform",
            inherited(&[wire::TEXT_TRANSFORM], Function(text_transform)),
        ),
        ("content", plain(&[wire::CONTENT], Function(content))),
        (
            "word-spacing",
            inherited(&[wire::WORD_SPACING], Function(word_spacing)),
        ),
        (
            "text-indent",
            inherited(&[wire::TEXT_INDENT], Function(text_indent)),
        ),
        (
            "text-shadow",
            inherited(&[wire::TEXT_SHADOW], Function(text_shadow)),
        ),
        (
            "box-shadow",
            plain(&[wire::BOX_SHADOW], Function(box_shadow)),
        ),
        (
            "outline",
            plain(
                &[
                    wire::OUTLINE_WIDTH,
                    wire::OUTLINE_STYLE,
                    wire::OUTLINE_COLOR,
                ],
                Function(outline),
            ),
        ),
        (
            "outline-width",
            plain(&[wire::OUTLINE_WIDTH], Pixels(wire::OUTLINE_WIDTH)),
        ),
        (
            "outline-style",
            plain(&[wire::OUTLINE_STYLE], Function(outline_style)),
        ),
        (
            "outline-color",
            plain(&[wire::OUTLINE_COLOR], Color(wire::OUTLINE_COLOR)),
        ),
        (
            "outline-offset",
            plain(&[wire::OUTLINE_OFFSET], Function(outline_offset)),
        ),
        (
            "text-align",
            on(
                ALIGNABLE,
                &[wire::TEXT_ALIGN],
                Keyword(TEXT_ALIGNS, wire::TEXT_ALIGN),
            ),
        ),
        (
            "white-space",
            on(
                &["text-area"],
                &[wire::WHITE_SPACE],
                Keyword(WHITE_SPACES, wire::WHITE_SPACE),
            ),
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
            "border-top",
            on(
                BORDERED,
                &[wire::BORDER_TOP_WIDTH, wire::BORDER_TOP_COLOR],
                Function(border_top),
            ),
        ),
        (
            "border-top-width",
            on(
                BORDERED,
                &[wire::BORDER_TOP_WIDTH],
                Pixels(wire::BORDER_TOP_WIDTH),
            ),
        ),
        (
            "border-top-color",
            on(
                BORDERED,
                &[wire::BORDER_TOP_COLOR],
                Color(wire::BORDER_TOP_COLOR),
            ),
        ),
        (
            "border-block-start",
            on(
                BORDERED,
                &[wire::BORDER_TOP_WIDTH, wire::BORDER_TOP_COLOR],
                Function(border_top),
            ),
        ),
        (
            "border-block-start-width",
            on(
                BORDERED,
                &[wire::BORDER_TOP_WIDTH],
                Pixels(wire::BORDER_TOP_WIDTH),
            ),
        ),
        (
            "border-block-start-color",
            on(
                BORDERED,
                &[wire::BORDER_TOP_COLOR],
                Color(wire::BORDER_TOP_COLOR),
            ),
        ),
        (
            "border-right",
            on(
                BORDERED,
                &[wire::BORDER_RIGHT_WIDTH, wire::BORDER_RIGHT_COLOR],
                Function(border_right),
            ),
        ),
        (
            "border-right-width",
            on(
                BORDERED,
                &[wire::BORDER_RIGHT_WIDTH],
                Pixels(wire::BORDER_RIGHT_WIDTH),
            ),
        ),
        (
            "border-right-color",
            on(
                BORDERED,
                &[wire::BORDER_RIGHT_COLOR],
                Color(wire::BORDER_RIGHT_COLOR),
            ),
        ),
        (
            "border-inline-end",
            on(
                BORDERED,
                &[wire::BORDER_RIGHT_WIDTH, wire::BORDER_RIGHT_COLOR],
                Function(border_right),
            ),
        ),
        (
            "border-inline-end-width",
            on(
                BORDERED,
                &[wire::BORDER_RIGHT_WIDTH],
                Pixels(wire::BORDER_RIGHT_WIDTH),
            ),
        ),
        (
            "border-inline-end-color",
            on(
                BORDERED,
                &[wire::BORDER_RIGHT_COLOR],
                Color(wire::BORDER_RIGHT_COLOR),
            ),
        ),
        (
            "border-bottom",
            on(
                BORDERED,
                &[wire::BORDER_BOTTOM_WIDTH, wire::BORDER_BOTTOM_COLOR],
                Function(border_bottom),
            ),
        ),
        (
            "border-bottom-width",
            on(
                BORDERED,
                &[wire::BORDER_BOTTOM_WIDTH],
                Pixels(wire::BORDER_BOTTOM_WIDTH),
            ),
        ),
        (
            "border-bottom-color",
            on(
                BORDERED,
                &[wire::BORDER_BOTTOM_COLOR],
                Color(wire::BORDER_BOTTOM_COLOR),
            ),
        ),
        (
            "border-block-end",
            on(
                BORDERED,
                &[wire::BORDER_BOTTOM_WIDTH, wire::BORDER_BOTTOM_COLOR],
                Function(border_bottom),
            ),
        ),
        (
            "border-block-end-width",
            on(
                BORDERED,
                &[wire::BORDER_BOTTOM_WIDTH],
                Pixels(wire::BORDER_BOTTOM_WIDTH),
            ),
        ),
        (
            "border-block-end-color",
            on(
                BORDERED,
                &[wire::BORDER_BOTTOM_COLOR],
                Color(wire::BORDER_BOTTOM_COLOR),
            ),
        ),
        (
            "border-left",
            on(
                BORDERED,
                &[wire::BORDER_LEFT_WIDTH, wire::BORDER_LEFT_COLOR],
                Function(border_left),
            ),
        ),
        (
            "border-left-width",
            on(
                BORDERED,
                &[wire::BORDER_LEFT_WIDTH],
                Pixels(wire::BORDER_LEFT_WIDTH),
            ),
        ),
        (
            "border-left-color",
            on(
                BORDERED,
                &[wire::BORDER_LEFT_COLOR],
                Color(wire::BORDER_LEFT_COLOR),
            ),
        ),
        (
            "border-inline-start",
            on(
                BORDERED,
                &[wire::BORDER_LEFT_WIDTH, wire::BORDER_LEFT_COLOR],
                Function(border_left),
            ),
        ),
        (
            "border-inline-start-width",
            on(
                BORDERED,
                &[wire::BORDER_LEFT_WIDTH],
                Pixels(wire::BORDER_LEFT_WIDTH),
            ),
        ),
        (
            "border-inline-start-color",
            on(
                BORDERED,
                &[wire::BORDER_LEFT_COLOR],
                Color(wire::BORDER_LEFT_COLOR),
            ),
        ),
        (
            "border-block",
            on(
                BORDERED,
                &[
                    wire::BORDER_TOP_WIDTH,
                    wire::BORDER_TOP_COLOR,
                    wire::BORDER_BOTTOM_WIDTH,
                    wire::BORDER_BOTTOM_COLOR,
                ],
                Function(border_block),
            ),
        ),
        (
            "border-inline",
            on(
                BORDERED,
                &[
                    wire::BORDER_LEFT_WIDTH,
                    wire::BORDER_LEFT_COLOR,
                    wire::BORDER_RIGHT_WIDTH,
                    wire::BORDER_RIGHT_COLOR,
                ],
                Function(border_inline),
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
                DECORATED,
                &[wire::TEXT_DECORATION],
                Function(text_decoration),
            ),
        ),
        ("cursor", inherited(&[wire::CURSOR], Function(cursor))),
    ])
});
