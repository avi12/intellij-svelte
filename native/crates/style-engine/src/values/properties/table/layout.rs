//! Flex layout, sizes, spacing, alignment and containers.

use crate::values::keys::engine;
use crate::values::keys::wire;
use crate::values::properties::table::DocRow;
use crate::values::properties::table::ImpossibleRow;
use crate::values::properties::Property;
use crate::values::properties::Translator;
use crate::values::properties::Translator::Function;
use crate::values::properties::{inherited, on, plain};
use crate::values::translate::container;
use crate::values::translate::container_name;
use crate::values::translate::container_type;
use crate::values::translate::layout::{
    alignment, containment, display, edges, flex, overflow, sizes,
};
use crate::values::translate::order;
use crate::values::translate::Spacing;

/// The inputs whose size can follow what is typed in them.
const SIZED_FIELDS: &[&str] = &[
    "text-field",
    "password-field",
    "number-field",
    "text-area",
    "search-field",
    "combo-box",
];

pub(super) const ROWS: &[(&str, Property)] = &[
    (
        "display",
        plain(&[wire::DISPLAY], Function(display::display)),
    ),
    (
        "visibility",
        inherited(&[wire::VISIBILITY], Function(display::visibility)),
    ),
    (
        "flex-direction",
        plain(&[wire::FLEX_DIRECTION], Function(flex::flex_direction)),
    ),
    (
        "flex-wrap",
        plain(&[wire::FLEX_WRAP], Function(flex::flex_wrap)),
    ),
    (
        "flex-flow",
        plain(
            &[wire::FLEX_DIRECTION, wire::FLEX_WRAP],
            Function(flex::flex_flow),
        ),
    ),
    (
        "flex-grow",
        plain(&[wire::FLEX_GROW], Function(flex::flex_grow)),
    ),
    (
        "flex-shrink",
        plain(&[wire::FLEX_SHRINK], Function(flex::flex_shrink)),
    ),
    (
        "flex-basis",
        plain(&[wire::FLEX_BASIS], Function(sizes::flex_basis)),
    ),
    (
        "flex",
        plain(
            &[wire::FLEX_GROW, wire::FLEX_SHRINK, wire::FLEX_BASIS],
            Function(flex::flex),
        ),
    ),
    ("order", plain(&[wire::ORDER], Function(order))),
    (
        "align-content",
        plain(&[wire::ALIGN_CONTENT], Function(alignment::align_content)),
    ),
    (
        "justify-content",
        plain(
            &[wire::JUSTIFY_CONTENT],
            Function(alignment::justify_content),
        ),
    ),
    (
        "align-items",
        plain(&[wire::ALIGN_ITEMS], Function(alignment::align_items)),
    ),
    (
        "justify-items",
        plain(&[wire::JUSTIFY_ITEMS], Function(alignment::justify_items)),
    ),
    (
        "align-self",
        plain(&[wire::ALIGN_SELF], Function(alignment::align_self)),
    ),
    (
        "justify-self",
        plain(&[wire::JUSTIFY_SELF], Function(alignment::justify_self)),
    ),
    (
        "place-content",
        plain(
            &[wire::ALIGN_CONTENT, wire::JUSTIFY_CONTENT],
            Function(alignment::place_content),
        ),
    ),
    (
        "place-items",
        plain(
            &[wire::ALIGN_ITEMS, wire::JUSTIFY_ITEMS],
            Function(alignment::place_items),
        ),
    ),
    (
        "place-self",
        plain(
            &[wire::ALIGN_SELF, wire::JUSTIFY_SELF],
            Function(alignment::place_self),
        ),
    ),
    ("gap", spaced!(Gap, wire::ROW_GAP, wire::COLUMN_GAP)),
    ("row-gap", spaced!(Gap, wire::ROW_GAP)),
    ("column-gap", spaced!(Gap, wire::COLUMN_GAP)),
    (
        "padding",
        spaced!(
            Padding,
            wire::PADDING_TOP,
            wire::PADDING_RIGHT,
            wire::PADDING_BOTTOM,
            wire::PADDING_LEFT
        ),
    ),
    ("padding-top", spaced!(Padding, wire::PADDING_TOP)),
    ("padding-right", spaced!(Padding, wire::PADDING_RIGHT)),
    ("padding-bottom", spaced!(Padding, wire::PADDING_BOTTOM)),
    ("padding-left", spaced!(Padding, wire::PADDING_LEFT)),
    (
        "padding-inline",
        spaced!(Padding, wire::PADDING_LEFT, wire::PADDING_RIGHT),
    ),
    (
        "padding-block",
        spaced!(Padding, wire::PADDING_TOP, wire::PADDING_BOTTOM),
    ),
    ("padding-inline-start", spaced!(Padding, wire::PADDING_LEFT)),
    ("padding-inline-end", spaced!(Padding, wire::PADDING_RIGHT)),
    ("padding-block-start", spaced!(Padding, wire::PADDING_TOP)),
    ("padding-block-end", spaced!(Padding, wire::PADDING_BOTTOM)),
    (
        "margin",
        spaced!(
            Margin,
            wire::MARGIN_TOP,
            wire::MARGIN_RIGHT,
            wire::MARGIN_BOTTOM,
            wire::MARGIN_LEFT
        ),
    ),
    ("margin-top", spaced!(Margin, wire::MARGIN_TOP)),
    ("margin-right", spaced!(Margin, wire::MARGIN_RIGHT)),
    ("margin-bottom", spaced!(Margin, wire::MARGIN_BOTTOM)),
    ("margin-left", spaced!(Margin, wire::MARGIN_LEFT)),
    (
        "margin-inline",
        spaced!(Margin, wire::MARGIN_LEFT, wire::MARGIN_RIGHT),
    ),
    (
        "margin-block",
        spaced!(Margin, wire::MARGIN_TOP, wire::MARGIN_BOTTOM),
    ),
    ("margin-inline-start", spaced!(Margin, wire::MARGIN_LEFT)),
    ("margin-inline-end", spaced!(Margin, wire::MARGIN_RIGHT)),
    ("margin-block-start", spaced!(Margin, wire::MARGIN_TOP)),
    ("margin-block-end", spaced!(Margin, wire::MARGIN_BOTTOM)),
    (
        "margin-trim",
        plain(&[wire::MARGIN_TRIM], Function(edges::margin_trim)),
    ),
    ("width", sized!(wire::WIDTH, wire::WIDTH_PERCENT)),
    ("inline-size", sized!(wire::WIDTH, wire::WIDTH_PERCENT)),
    ("height", sized!(wire::HEIGHT)),
    ("block-size", sized!(wire::HEIGHT)),
    (
        "min-width",
        sized!(wire::MIN_WIDTH, wire::MIN_WIDTH_PERCENT),
    ),
    (
        "min-inline-size",
        sized!(wire::MIN_WIDTH, wire::MIN_WIDTH_PERCENT),
    ),
    ("min-height", sized!(wire::MIN_HEIGHT)),
    ("min-block-size", sized!(wire::MIN_HEIGHT)),
    (
        "max-width",
        sized!(wire::MAX_WIDTH, wire::MAX_WIDTH_PERCENT),
    ),
    (
        "max-inline-size",
        sized!(wire::MAX_WIDTH, wire::MAX_WIDTH_PERCENT),
    ),
    ("max-height", sized!(wire::MAX_HEIGHT)),
    ("max-block-size", sized!(wire::MAX_HEIGHT)),
    (
        "aspect-ratio",
        plain(&[wire::ASPECT_RATIO], Function(sizes::aspect_ratio)),
    ),
    ("zoom", plain(&[engine::ZOOM], Function(sizes::zoom))),
    (
        "box-sizing",
        plain(&[wire::BOX_SIZING], Function(edges::box_sizing)),
    ),
    (
        "field-sizing",
        on(
            SIZED_FIELDS,
            &[wire::FIELD_SIZING],
            Function(containment::field_sizing),
        ),
    ),
    (
        "overflow",
        plain(
            &[wire::OVERFLOW_X, wire::OVERFLOW_Y],
            Function(overflow::overflow),
        ),
    ),
    (
        "overflow-x",
        plain(&[wire::OVERFLOW_X], Function(overflow::overflow_x)),
    ),
    (
        "overflow-inline",
        plain(&[wire::OVERFLOW_X], Function(overflow::overflow_x)),
    ),
    (
        "overflow-y",
        plain(&[wire::OVERFLOW_Y], Function(overflow::overflow_y)),
    ),
    (
        "overflow-block",
        plain(&[wire::OVERFLOW_Y], Function(overflow::overflow_y)),
    ),
    (
        "contain",
        plain(&[wire::CONTAIN], Function(containment::contain)),
    ),
    (
        "content-visibility",
        plain(
            &[wire::CONTENT_VISIBILITY],
            Function(containment::content_visibility),
        ),
    ),
    (
        "contain-intrinsic-size",
        plain(
            &[
                wire::CONTAIN_INTRINSIC_WIDTH,
                wire::CONTAIN_INTRINSIC_HEIGHT,
            ],
            Function(containment::intrinsic_size),
        ),
    ),
    (
        "contain-intrinsic-width",
        plain(
            &[wire::CONTAIN_INTRINSIC_WIDTH],
            Function(containment::intrinsic_width),
        ),
    ),
    (
        "contain-intrinsic-inline-size",
        plain(
            &[wire::CONTAIN_INTRINSIC_WIDTH],
            Function(containment::intrinsic_width),
        ),
    ),
    (
        "contain-intrinsic-height",
        plain(
            &[wire::CONTAIN_INTRINSIC_HEIGHT],
            Function(containment::intrinsic_height),
        ),
    ),
    (
        "contain-intrinsic-block-size",
        plain(
            &[wire::CONTAIN_INTRINSIC_HEIGHT],
            Function(containment::intrinsic_height),
        ),
    ),
    (
        "reading-flow",
        plain(&[wire::READING_FLOW], Function(edges::reading_flow)),
    ),
    (
        "reading-order",
        plain(&[wire::READING_ORDER], Function(edges::reading_order)),
    ),
    (
        "table-layout",
        plain(&[wire::TABLE_LAYOUT], Function(edges::table_layout)),
    ),
    (
        "border-collapse",
        inherited(&[wire::BORDER_COLLAPSE], Function(edges::border_collapse)),
    ),
    (
        "border-spacing",
        inherited(
            &[wire::BORDER_SPACING_X, wire::BORDER_SPACING_Y],
            Function(edges::border_spacing),
        ),
    ),
    (
        "caption-side",
        inherited(&[wire::CAPTION_SIDE], Function(edges::caption_side)),
    ),
    (
        "empty-cells",
        inherited(&[wire::EMPTY_CELLS], Function(edges::empty_cells)),
    ),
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
];

pub(super) const DOCS: &[DocRow] = &[
    (&["display"], "block, inline, inline-block, flex, inline-flex, grid, inline-grid, flow-root, contents, list-item, table and its parts, none", "block stacks children, flex lays them in a row or column, grid in columns; an inline one shares lines with its neighbours; contents leaves its box out; none hides"),
    (&["visibility"], "visible, hidden, collapse", "hidden keeps the element's room; collapse gives it up in a flex panel or a table"),
    (&["flex-direction"], "row, row-reverse, column, column-reverse", "the direction of a flex panel"),
    (&["flex-wrap"], "nowrap, wrap, wrap-reverse, balance", "lets a flex panel break its children onto more lines (reverse stacks them from the far side, balance makes them about as long as each other)"),
    (&["flex-flow"], "a direction and a wrap", "flex-direction and flex-wrap in one"),
    (&["flex-grow"], "number", "the share of the spare space the child takes"),
    (&["flex-shrink"], "number", "how much of a shortfall the child gives up; 0 keeps its size"),
    (&["flex-basis"], "length, %, auto, content, min-content, max-content, fit-content", "the length the child grows and shrinks from"),
    (&["flex"], "number, none, auto, or grow shrink basis", "the grow, the shrink and the basis in one; `flex: 1` starts from nothing, so such children end up equal"),
    (&["order"], "integer", "lays children out by it, lowest first, then in markup order"),
    (&["align-content"], "start, center, end, flex-start, flex-end, stretch, space-between, space-around, space-evenly, baseline", "how the lines of a wrapping panel, or the children of a block panel, share the space down it"),
    (&["justify-content"], "start, center, end, flex-start, flex-end, left, right, space-between, space-around, space-evenly, stretch", "how children share the space along a panel when none of them grows"),
    (&["align-items", "align-self"], "start, center, end, flex-start, flex-end, self-start, self-end, stretch, baseline, last baseline", "where children, or this child, sit across a flex panel; `safe` or `unsafe` before a place says what happens to one that does not fit"),
    (&["justify-items", "justify-self"], "start, center, end, left, right, self-start, self-end, stretch, baseline", "where children, or this child, sit across a block panel or a grid's column"),
    (&["place-content", "place-items", "place-self"], "one or two alignments", "the align- and the justify- property in one"),
    (&["gap"], "length, % (one or two)", "the space between children"),
    (&["row-gap"], "length, %", "the space between rows"),
    (&["column-gap"], "length, %", "the space between columns"),
    (&["padding"], "length, % (one to four)", "the space inside a panel's border; a share is of the width around it"),
    (&["padding-top", "padding-right", "padding-bottom", "padding-left", "padding-inline-start", "padding-inline-end", "padding-block-start", "padding-block-end"], "length, %", "padding on one side"),
    (&["padding-inline", "padding-block"], "length, % (one or two)", "padding on both sides of an axis"),
    (&["margin"], "length, %, auto (one to four)", "the space around a child inside its panel; auto takes what is left, and a negative one pulls it over its neighbour"),
    (&["margin-top", "margin-right", "margin-bottom", "margin-left", "margin-inline-start", "margin-inline-end", "margin-block-start", "margin-block-end"], "length, %, auto", "margin on one side"),
    (&["margin-inline", "margin-block"], "length, %, auto (one or two)", "margin on both sides of an axis"),
    (&["margin-trim"], "none, block, inline, block-start, block-end, inline-start, inline-end", "takes the margins off the children at those edges of the panel"),
    (&["width", "min-width", "max-width", "inline-size", "min-inline-size", "max-inline-size"], "length, %, auto, min-content, max-content, fit-content, stretch, calc-size()", "the preferred, minimum or maximum width"),
    (&["height", "min-height", "max-height", "block-size", "min-block-size", "max-block-size"], "length, %, auto, min-content, max-content, fit-content, stretch, calc-size()", "the preferred, minimum or maximum height; a share is of a panel whose height is not its content's"),
    (&["aspect-ratio"], "ratio, auto", "sizes the side the style leaves out from the other one"),
    (&["zoom"], "number, %, normal", "makes every length and font size of an element and what is in it that many times larger; the native parts of a control keep their size"),
    (&["box-sizing"], "border-box, content-box", "whether a size includes the padding and the border; it does unless you say content-box"),
    (&["field-sizing"], "fixed, content", "content makes an input as large as what is typed in it"),
    (&["overflow", "overflow-x", "overflow-y", "overflow-inline", "overflow-block"], "hidden, clip, scroll, auto", "scroll and auto put scroll bars on a panel; content past the edge is cut with every value, as Swing does"),
    (&["contain"], "none, size, inline-size, layout, style, paint, content, strict", "size and inline-size leave the content out of the panel's size; the others are how every panel works already"),
    (&["content-visibility"], "visible, auto, hidden", "hidden leaves the content out as if there were none; auto changes nothing you can see, since what is off screen is never painted"),
    (&["contain-intrinsic-size", "contain-intrinsic-width", "contain-intrinsic-height", "contain-intrinsic-inline-size", "contain-intrinsic-block-size"], "none, length, auto length", "the size a panel has in place of a content that `contain` or `content-visibility` leaves out"),
    (&["reading-flow"], "normal, source-order, flex-visual, flex-flow, grid-rows, grid-columns, grid-order", "the order Tab goes through a panel's children in; normal is the IDE's own, by where they are"),
    (&["reading-order"], "integer", "which child Tab reaches first, lowest first"),
    (&["border-collapse"], "separate, collapse", "whether the cells of a `display: table` panel share their borders"),
    (&["border-spacing"], "length (one or two)", "the space between the cells of a table"),
    (&["caption-side"], "top, bottom", "the side of a table its caption stands on"),
    (&["empty-cells"], "show, hide", "whether a cell with nothing in it shows its box"),
    (&["table-layout"], "auto, fixed", "fixed takes the width of the columns from the first row"),
    (&["container-type"], "normal, size, inline-size, scroll-state", "makes the element a container that its descendants' `@container` rules measure, or ask where it is scrolled"),
    (&["container-name"], "names, none", "names the container, for `@container name (...)`"),
    (&["container"], "name / type", "the name and the type of a container in one"),
];

pub(super) const IMPOSSIBLE: &[ImpossibleRow] = &[(
    &["overflow-clip-margin"],
    "Swing clips every element to its own bounds, so nothing shows past them: give the panel a padding",
)];
