//! What is drawn with a text: its lines, its emphasis marks, its outline and its fill.

use crate::javascript::number::js_trim;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire;
use crate::values::read::line_width;
use crate::values::translate::single;
use crate::values::translate::text::content::read_string;
use crate::values::translate::text::words::{
    choice, keys, length, own_color, text, unsupported, words_of, Reading,
};
use crate::values::value::{parse_length, split_value};
use crate::values::Translation;

const NONE: &str = "none";
const AUTO: &str = "auto";
const FROM_FONT: &str = "from-font";
/// The lines a text may have at once.
const LINES: &[&[&str]] = &[&["underline"], &["overline"], &["line-through"]];
const LINE_WORDS: &[&str] = &[
    NONE,
    "underline",
    "overline",
    "line-through",
    "spelling-error",
    "grammar-error",
];
/// The marks an editor draws under what it finds, which stand alone.
const ERRORS: &[&str] = &["spelling-error", "grammar-error"];
const STYLES: &[&str] = &["solid", "double", "dotted", "dashed", "wavy"];
const SKIPS: &[&str] = &[AUTO, NONE, "all"];
const UNDERLINE_WORDS: &[&str] = &[AUTO, FROM_FONT, "under", "left", "right"];
const UNDERLINES: &[&[&str]] = &[&[FROM_FONT, "under"], &["left", "right"]];
const EMPHASES: &[&[&str]] = &[
    &["filled", "open"],
    &["dot", "circle", "double-circle", "triangle", "sesame"],
];
const EMPHASIS_WORDS: &[&str] = &[
    NONE,
    "filled",
    "open",
    "dot",
    "circle",
    "double-circle",
    "triangle",
    "sesame",
    "a string",
];
const EMPHASIS_SIDES: &[&[&str]] = &[&["over", "under"], &["right", "left"]];
const EMPHASIS_SIDE_WORDS: &[&str] = &[AUTO, "over", "under", "right", "left"];
const MOST_INSETS: usize = 2;

/// `text-decoration-line`: the lines drawn with the text.
pub(crate) fn text_decoration_line(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let is_alone = lower == NONE || ERRORS.contains(&lower.as_str());
    if is_alone {
        return single(wire::TEXT_DECORATION, text(lower));
    }

    let words = words_of(LINES, value).ok_or_else(|| unsupported(value, LINE_WORDS))?;
    single(wire::TEXT_DECORATION, text(words.join(" ")))
}

/// `text-decoration-style`.
pub(crate) fn text_decoration_style(value: &str) -> Translation {
    choice(STYLES, wire::TEXT_DECORATION_STYLE, value)
}

/// `text-decoration-color`.
pub(crate) fn text_decoration_color(value: &str) -> Translation {
    own_color(wire::TEXT_DECORATION_COLOR, value)
}

fn length_or_auto(key: &'static str, value: &str, should_be_positive: bool) -> Translation {
    if js_trim(value).eq_ignore_ascii_case(AUTO) {
        return Ok(keys([(key, WireValue::Null)]));
    }

    length(value)
        .filter(|length| !(should_be_positive && length.is_negative()))
        .map(|length| keys([(key, length.to_wire())]))
        .ok_or_else(|| format!("\"{value}\" is not \"auto\", a length or a percentage"))
}

/// `text-decoration-thickness`: a percentage is of the font size.
pub(crate) fn text_decoration_thickness(value: &str) -> Translation {
    if js_trim(value).eq_ignore_ascii_case(FROM_FONT) {
        return single(wire::TEXT_DECORATION_THICKNESS, text(FROM_FONT));
    }

    length_or_auto(wire::TEXT_DECORATION_THICKNESS, value, true)
}

/// `text-underline-offset`.
pub(crate) fn text_underline_offset(value: &str) -> Translation {
    length_or_auto(wire::TEXT_UNDERLINE_OFFSET, value, false)
}

/// `text-underline-position`.
pub(crate) fn text_underline_position(value: &str) -> Translation {
    if js_trim(value).eq_ignore_ascii_case(AUTO) {
        return Ok(keys([(wire::TEXT_UNDERLINE_POSITION, WireValue::Null)]));
    }

    words_of(UNDERLINES, value)
        .map(|words| keys([(wire::TEXT_UNDERLINE_POSITION, text(words.join(" ")))]))
        .ok_or_else(|| unsupported(value, UNDERLINE_WORDS))
}

/// `text-decoration-skip-ink`.
pub(crate) fn text_decoration_skip_ink(value: &str) -> Translation {
    choice(SKIPS, wire::TEXT_DECORATION_SKIP_INK, value)
}

/// `text-decoration-inset`: how much shorter the lines are than the text, at its start and end.
pub(crate) fn text_decoration_inset(value: &str) -> Translation {
    let unreadable = || format!("\"{value}\" is not \"auto\" or one or two lengths");
    if js_trim(value).eq_ignore_ascii_case(AUTO) {
        return single(wire::TEXT_DECORATION_INSET, text(AUTO));
    }

    let mut insets = split_value(&value.to_lowercase())
        .iter()
        .map(|part| parse_length(part).map(WireValue::Number))
        .collect::<Option<Vec<_>>>()
        .filter(|insets| (1..=MOST_INSETS).contains(&insets.len()))
        .ok_or_else(unreadable)?;
    if let [both] = insets.as_slice() {
        insets.push(both.clone());
    }

    single(wire::TEXT_DECORATION_INSET, WireValue::Array(insets))
}

/// `text-decoration`: the lines, and any of their style, color and thickness.
pub(crate) fn text_decoration(value: &str) -> Translation {
    let unreadable = || unsupported(value, LINE_WORDS);
    let mut lines: Vec<String> = Vec::new();
    let mut object = JsObject::new();
    let mut taken: Vec<&str> = Vec::new();
    for part in split_value(value) {
        if text_decoration_line(&part).is_ok() {
            lines.push(part);
            continue;
        }

        let readers: [(&str, Reading); 3] = [
            ("style", text_decoration_style),
            ("color", text_decoration_color),
            ("thickness", text_decoration_thickness),
        ];
        let found = readers
            .into_iter()
            .find_map(|(name, read)| Some((name, read(&part).ok()?)));
        let (name, written) = found.ok_or_else(unreadable)?;
        if taken.contains(&name) {
            return Err(unreadable());
        }

        taken.push(name);
        object.assign(&written);
    }

    let is_empty = lines.is_empty() && taken.is_empty();
    if is_empty {
        return Err(unreadable());
    }

    let mut whole = if lines.is_empty() {
        text_decoration_line(NONE)?
    } else {
        text_decoration_line(&lines.join(" "))?
    };
    whole.assign(&object);
    Ok(whole)
}

// The character of a mark. One without a shape is a circle, or a sesame dot in a vertical text,
// which the host knows.
fn emphasis_mark(words: &[&str]) -> Option<&'static str> {
    let is_open = words.contains(&"open");
    let shape = words
        .iter()
        .find(|word| !matches!(**word, "filled" | "open"));
    let (filled, open) = match shape {
        None => ("filled", "open"),
        Some(&"dot") => ("\u{2022}", "\u{25e6}"),
        Some(&"circle") => ("\u{25cf}", "\u{25cb}"),
        Some(&"double-circle") => ("\u{25c9}", "\u{25ce}"),
        Some(&"triangle") => ("\u{25b2}", "\u{25b3}"),
        Some(&"sesame") => ("\u{fe45}", "\u{fe46}"),
        Some(_) => return None,
    };
    Some(if is_open { open } else { filled })
}

/// `text-emphasis-style`: the mark beside each character.
pub(crate) fn text_emphasis_style(value: &str) -> Translation {
    let value = js_trim(value);
    if value.eq_ignore_ascii_case(NONE) {
        return Ok(keys([(wire::TEXT_EMPHASIS_STYLE, WireValue::Null)]));
    }

    if let Some((written, "")) = read_string(value) {
        let mark: String = written.chars().take(1).collect();
        return single(wire::TEXT_EMPHASIS_STYLE, text(mark));
    }

    words_of(EMPHASES, value)
        .and_then(|words| emphasis_mark(&words))
        .map(|mark| keys([(wire::TEXT_EMPHASIS_STYLE, text(mark))]))
        .ok_or_else(|| unsupported(value, EMPHASIS_WORDS))
}

/// `text-emphasis-color`.
pub(crate) fn text_emphasis_color(value: &str) -> Translation {
    own_color(wire::TEXT_EMPHASIS_COLOR, value)
}

/// `text-emphasis`: a mark and its color.
pub(crate) fn text_emphasis(value: &str) -> Translation {
    let (colors, marks): (Vec<String>, Vec<String>) = split_value(value)
        .into_iter()
        .partition(|part| text_emphasis_color(part).is_ok());
    let color = match colors.as_slice() {
        [] => "currentcolor",
        [color] => color,
        _ => return Err(unsupported(value, EMPHASIS_WORDS)),
    };
    let mark = if marks.is_empty() {
        NONE.to_owned()
    } else {
        marks.join(" ")
    };
    let mut object = text_emphasis_style(&mark)?;
    object.assign(&text_emphasis_color(color)?);
    Ok(object)
}

/// `text-emphasis-position`.
pub(crate) fn text_emphasis_position(value: &str) -> Translation {
    if js_trim(value).eq_ignore_ascii_case(AUTO) {
        return Ok(keys([(wire::TEXT_EMPHASIS_POSITION, WireValue::Null)]));
    }

    words_of(EMPHASIS_SIDES, value)
        .map(|words| keys([(wire::TEXT_EMPHASIS_POSITION, text(words.join(" ")))]))
        .ok_or_else(|| unsupported(value, EMPHASIS_SIDE_WORDS))
}

/// `-webkit-text-fill-color`: what fills the letters in place of their color.
pub(crate) fn text_fill_color(value: &str) -> Translation {
    own_color(wire::TEXT_FILL_COLOR, value)
}

/// `-webkit-text-stroke-color`.
pub(crate) fn text_stroke_color(value: &str) -> Translation {
    own_color(wire::TEXT_STROKE_COLOR, value)
}

/// `-webkit-text-stroke-width`: how wide the line around each letter is.
pub(crate) fn text_stroke_width(value: &str) -> Translation {
    line_width(value)
        .map(|width| keys([(wire::TEXT_STROKE_WIDTH, WireValue::Number(width))]))
        .ok_or_else(|| format!("\"{value}\" is not a length, thin, medium or thick"))
}

/// `-webkit-text-stroke`: a width and a color.
pub(crate) fn text_stroke(value: &str) -> Translation {
    let mut object = keys([
        (wire::TEXT_STROKE_WIDTH, WireValue::Number(0.0)),
        (wire::TEXT_STROKE_COLOR, WireValue::Null),
    ]);
    let parts = split_value(value);
    let is_malformed = parts.is_empty() || parts.len() > 2;
    if is_malformed {
        return Err(format!("\"{value}\" is not \"<width> <color>\""));
    }

    for part in parts {
        let found = text_stroke_width(&part).or_else(|_| text_stroke_color(&part))?;
        object.assign(&found);
    }

    Ok(object)
}
