//! Fonts, text and generated content.

use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire;
use crate::values::properties::inherited;
use crate::values::properties::on;
use crate::values::properties::plain;
use crate::values::properties::table::DocRow;
use crate::values::properties::table::ImpossibleRow;
use crate::values::properties::Property;
use crate::values::properties::ALIGNABLE;
use crate::values::properties::DECORATED;
use crate::values::read::length;
use crate::values::translate::content;
use crate::values::translate::font;
use crate::values::translate::font_family;
use crate::values::translate::font_weight;
use crate::values::translate::letter_spacing;
use crate::values::translate::line_height;
use crate::values::translate::text_decoration;
use crate::values::translate::text_indent;
use crate::values::translate::text_shadow;
use crate::values::translate::text_transform;
use crate::values::translate::word_spacing;
use crate::values::translate::FONT_STYLES;
use crate::values::translate::TEXT_ALIGNS;
use crate::values::translate::WHITE_SPACES;
use crate::values::Translation;

use crate::values::properties::Translator::{Color, Function, Keyword};

fn font_size(value: &str) -> Translation {
    let size = length(value).filter(|size| *size >= 0.0).ok_or_else(|| {
        format!("\"{value}\" is not a length in px (a size is \"0\" or a number of px)")
    })?;
    let mut object = JsObject::new();
    object.insert(wire::FONT_SIZE, WireValue::Number(size));
    Ok(object)
}

pub(super) const ROWS: &[(&str, Property)] = &[
    ("color", inherited(&[wire::COLOR], Color(wire::COLOR))),
    (
        "font-weight",
        inherited(&[wire::FONT_WEIGHT], Function(font_weight)),
    ),
    (
        "font-size",
        inherited(&[wire::FONT_SIZE], Function(font_size)),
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
        "text-decoration",
        on(
            DECORATED,
            &[wire::TEXT_DECORATION],
            Function(text_decoration),
        ),
    ),
];

pub(super) const DOCS: &[DocRow] = &[
    (&["color"], "color", "the text color"),
    (&["font-weight"], "normal, bold, number", "bold from 600"),
    (&["font-size"], "px", "the text size"),
    (&["font-style"], "normal, italic", "italic text"),
    (&["font-family"], "a family name", "the first family listed"),
    (&["font"], "[italic] [weight] <size>px <family>", "the style, weight, size and family in one"),
    (&["letter-spacing"], "normal, px", "the space between letters"),
    (&["line-height"], "normal, number, %, px", "the height of a line of text, on labels, links, buttons, check boxes and the text inputs"),
    (&["text-transform"], "none, uppercase, lowercase, capitalize", "the case the text of a label, a link, a button, a check box or a radio is shown in; the value stays as written"),
    (&["content"], "strings, attr(name), open-quote, close-quote, none", "the generated text of a `::before` or `::after`"),
    (&["word-spacing"], "normal, px", "extra space between words, on the same components as `text-transform`"),
    (&["text-indent"], "px", "the space before the text of a one-line component"),
    (&["text-shadow"], "none, <x> <y> [blur] [color], ...", "shadows behind the text of a label, a link, a check box or a radio"),
    (&["text-align"], "start, center, end, left, right", "where one line of text sits in a label, a link, a button, a check box or a one-line input"),
    (&["white-space"], "normal, pre-wrap, pre, nowrap", "pre and nowrap stop a text area wrapping its lines"),
    (&["text-decoration"], "none, underline, line-through", "a line under or through the text of a link, a label, a button, a check box or a text input"),
];

pub(super) const IMPOSSIBLE: &[ImpossibleRow] = &[];
