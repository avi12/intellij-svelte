//! Flex layout, sizes, spacing, alignment and containers.

use crate::values::keys::engine;
use crate::values::keys::wire;
use crate::values::properties::plain;
use crate::values::properties::table::DocRow;
use crate::values::properties::table::ImpossibleRow;
use crate::values::properties::Property;
use crate::values::properties::Translator;
use crate::values::properties::MARGIN;
use crate::values::properties::PADDING;
use crate::values::translate::align_self;
use crate::values::translate::aspect_ratio;
use crate::values::translate::container;
use crate::values::translate::container_name;
use crate::values::translate::container_type;
use crate::values::translate::flex;
use crate::values::translate::flex_flow;
use crate::values::translate::flex_grow;
use crate::values::translate::flex_shrink;
use crate::values::translate::flex_wrap;
use crate::values::translate::order;
use crate::values::translate::overflow;
use crate::values::translate::overflow_x;
use crate::values::translate::overflow_y;
use crate::values::translate::ALIGNS;
use crate::values::translate::DIRECTIONS;
use crate::values::translate::DISPLAYS;
use crate::values::translate::JUSTIFIES;

use crate::values::properties::Translator::{Aligned, Function, Keyword, Pixels};

pub(super) const ROWS: &[(&str, Property)] = &[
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
    ("flex-wrap", plain(&[wire::FLEX_WRAP], Function(flex_wrap))),
    (
        "flex-flow",
        plain(
            &[wire::FLEX_DIRECTION, wire::FLEX_WRAP],
            Function(flex_flow),
        ),
    ),
    ("order", plain(&[wire::ORDER], Function(order))),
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
];

pub(super) const DOCS: &[DocRow] = &[
    (&["display"], "block, flex, grid, none", "block stacks children, flex lays them in a row or column, grid in columns, none hides"),
    (&["flex-direction"], "row, column", "the direction of a flex panel"),
    (&["flex-grow"], "number", "the share of the spare space the child takes"),
    (&["flex-shrink"], "number", "how much of a shortfall the child gives up; 0 keeps its size"),
    (&["flex"], "number, none, auto, or grow shrink basis", "the grow and shrink of the shorthand (basis 0 or auto)"),
    (&["gap"], "px (one or two)", "the space between children"),
    (&["row-gap"], "px", "the space between rows"),
    (&["column-gap"], "px", "the space between columns"),
    (&["flex-wrap"], "nowrap, wrap, wrap-reverse", "lets a flex panel break its children onto more lines (reverse stacks them from the far side)"),
    (&["flex-flow"], "a direction and a wrap", "flex-direction and flex-wrap in one"),
    (&["order"], "integer", "lays children out by it, lowest first, then in markup order"),
    (&["overflow", "overflow-x", "overflow-y"], "hidden, clip", "content past the edge is cut, which Swing always does"),
    (&["align-items"], "start, center, end, stretch", "where children sit across a flex panel"),
    (&["align-self"], "auto, start, center, end, stretch", "where this child sits across its parent's flex direction, instead of the parent's `align-items`"),
    (&["justify-content"], "start, center, end", "where children pack along a flex panel with no growing child"),
    (&["padding"], "px (one to four)", "the empty border inside a panel"),
    (&["padding-top", "padding-right", "padding-bottom", "padding-left", "padding-inline-start", "padding-inline-end", "padding-block-start", "padding-block-end"], "px", "padding on one side"),
    (&["margin"], "px (one to four)", "the space around a child inside its panel"),
    (&["margin-top", "margin-right", "margin-bottom", "margin-left", "margin-inline-start", "margin-inline-end", "margin-block-start", "margin-block-end"], "px", "margin on one side"),
    (&["padding-inline", "padding-block"], "px (one or two)", "padding on both sides of an axis"),
    (&["margin-inline", "margin-block"], "px (one or two)", "margin on both sides of an axis"),
    (&["inline-size", "min-inline-size", "max-inline-size", "width", "min-width", "max-width"], "px, %, auto", "the preferred, minimum or maximum size"),
    (&["block-size", "min-block-size", "max-block-size", "height", "min-height", "max-height"], "px, auto", "the preferred, minimum or maximum size"),
    (&["container-type"], "normal, size, inline-size, scroll-state", "makes the element a container that its descendants' `@container` rules measure, or ask where it is scrolled"),
    (&["container-name"], "names, none", "names the container, for `@container name (...)`"),
    (&["container"], "name / type", "the name and the type of a container in one"),
    (&["aspect-ratio"], "ratio, auto", "sizes the other side from a width or a height in px (a box with neither is warned)"),
];

pub(super) const IMPOSSIBLE: &[ImpossibleRow] = &[];
