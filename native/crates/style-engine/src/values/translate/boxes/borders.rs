//! `border`: the width, the style and the color of each side, for all sides, one axis or one side
//! (the logical names run left to right, top to bottom).

use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire;
use crate::values::read::line_width;
use crate::values::translate::boxes::background::box_color;
use crate::values::translate::boxes::corners::CORNER_RADII;
use crate::values::translate::boxes::nine_slice::BORDER_IMAGE;
use crate::values::translate::shapes::text;
use crate::values::translate::single;
use crate::values::value::split_value;
use crate::values::Translation;

const BORDER_PARTS: usize = 3;
/// What a border with a style and no width has.
const MEDIUM: f64 = 3.0;
const SOLID: &str = "solid";
const NONE: &str = "none";
const HIDDEN: &str = "hidden";

/// How a line can be drawn.
pub(crate) const LINE_STYLES: &[&str] = &[
    NONE, HIDDEN, SOLID, "dashed", "dotted", "double", "groove", "ridge", "inset", "outset",
];

/// The keys of one side, or of all four.
struct Side {
    width: &'static str,
    style: &'static str,
    color: &'static str,
}

const TOP: Side = Side {
    width: wire::BORDER_TOP_WIDTH,
    style: wire::BORDER_TOP_STYLE,
    color: wire::BORDER_TOP_COLOR,
};
const RIGHT: Side = Side {
    width: wire::BORDER_RIGHT_WIDTH,
    style: wire::BORDER_RIGHT_STYLE,
    color: wire::BORDER_RIGHT_COLOR,
};
const BOTTOM: Side = Side {
    width: wire::BORDER_BOTTOM_WIDTH,
    style: wire::BORDER_BOTTOM_STYLE,
    color: wire::BORDER_BOTTOM_COLOR,
};
const LEFT: Side = Side {
    width: wire::BORDER_LEFT_WIDTH,
    style: wire::BORDER_LEFT_STYLE,
    color: wire::BORDER_LEFT_COLOR,
};
const ALL: Side = Side {
    width: wire::BORDER_WIDTH,
    style: wire::BORDER_STYLE,
    color: wire::BORDER_COLOR,
};

const SIDE_WIDTHS: [&str; 4] = [TOP.width, RIGHT.width, BOTTOM.width, LEFT.width];
const SIDE_STYLES: [&str; 4] = [TOP.style, RIGHT.style, BOTTOM.style, LEFT.style];
const SIDE_COLORS: [&str; 4] = [TOP.color, RIGHT.color, BOTTOM.color, LEFT.color];
/// All the single sides say, and the style of the whole, which `border` leaves out when it is solid.
const SIDES: [&str; 13] = [
    ALL.style,
    TOP.width,
    TOP.style,
    TOP.color,
    RIGHT.width,
    RIGHT.style,
    RIGHT.color,
    BOTTOM.width,
    BOTTOM.style,
    BOTTOM.color,
    LEFT.width,
    LEFT.style,
    LEFT.color,
];
const NOTHING: &[&str] = &[];

/// The keys a declaration for the whole box writes over without naming them in its value.
pub(crate) fn overruled_by(property: &str) -> [&'static [&'static str]; 2] {
    match property {
        "border" => [&SIDES, &BORDER_IMAGE],
        "border-width" => [&SIDE_WIDTHS, NOTHING],
        "border-style" => [&SIDE_STYLES, NOTHING],
        "border-color" => [&SIDE_COLORS, NOTHING],
        "border-radius" => [&CORNER_RADII, NOTHING],
        _ => [NOTHING, NOTHING],
    }
}

/// Reads one word of a line, giving what the host reads.
type ReadPart = fn(&str) -> Option<WireValue>;

/// What a property of lines writes: how it reads a word, and what to say when it cannot.
struct Reader {
    read: ReadPart,
    expected: &'static str,
}

const WIDTHS: Reader = Reader {
    read: |word| line_width(word).map(WireValue::Number),
    expected: "a width: thin, medium, thick or a length in px",
};
const STYLES: Reader = Reader {
    read: |word| {
        let lower = word.to_lowercase();
        LINE_STYLES.contains(&lower.as_str()).then(|| text(&lower))
    },
    expected:
        "a style: none, hidden, solid, dashed, dotted, double, groove, ridge, inset or outset",
};
const COLORS: Reader = Reader {
    read: |word| box_color(word).map(WireValue::Text),
    expected: "a color",
};

impl Reader {
    fn words(&self, value: &str) -> Result<Vec<WireValue>, String> {
        split_value(value)
            .iter()
            .map(|word| (self.read)(word))
            .collect::<Option<Vec<_>>>()
            .filter(|found| !found.is_empty())
            .ok_or_else(|| format!("\"{value}\" is not {}", self.expected))
    }

    fn one(&self, value: &str, key: &'static str) -> Translation {
        match self.words(value)?.as_slice() {
            [only] => single(key, only.clone()),
            _ => Err(format!("\"{value}\" is not {}", self.expected)),
        }
    }

    // One value goes to the key of the whole box, several to the sides'.
    fn around(&self, value: &str, whole: &'static str, sides: [&'static str; 4]) -> Translation {
        let found = self.words(value)?;
        if let [only] = found.as_slice() {
            return single(whole, only.clone());
        }

        let all = four(&found).ok_or_else(|| format!("\"{value}\" has more than four values"))?;
        Ok(keyed(sides.into_iter().zip(all)))
    }

    // One or two values for the start and the end of an axis.
    fn axis(&self, value: &str, [start, end]: [&'static str; 2]) -> Translation {
        let found = self.words(value)?;
        let (first, second) = match found.as_slice() {
            [both] => (both, both),
            [first, second] => (first, second),
            _ => return Err(format!("\"{value}\" has more than two values")),
        };
        Ok(keyed([(start, first.clone()), (end, second.clone())]))
    }
}

/// An object of these keys.
pub(crate) fn keyed(entries: impl IntoIterator<Item = (&'static str, WireValue)>) -> JsObject {
    let mut object = JsObject::new();
    for (key, value) in entries {
        object.insert(key, value);
    }

    object
}

/// One to four values in the order top, right, bottom, left, the missing ones taken from their
/// opposite side.
pub(crate) fn four<T: Clone>(found: &[T]) -> Option<[T; 4]> {
    let (top, right, bottom, left) = match found {
        [all] => (all, all, all, all),
        [block, inline] => (block, inline, block, inline),
        [top, inline, bottom] => (top, inline, bottom, inline),
        [top, right, bottom, left] => (top, right, bottom, left),
        _ => return None,
    };
    Some([top.clone(), right.clone(), bottom.clone(), left.clone()])
}

/// The width, the style and the color of a line, in any order.
#[derive(Default)]
pub(crate) struct Line {
    pub(crate) width: Option<f64>,
    pub(crate) style: Option<String>,
    pub(crate) color: Option<String>,
}

impl Line {
    /// Whether it says there is no line.
    pub(crate) fn is_none(&self) -> bool {
        matches!(self.style.as_deref(), Some(NONE | HIDDEN))
    }

    /// Reads up to three words; `styles` are those the property has.
    pub(crate) fn read(value: &str, styles: &[&str]) -> Result<Self, String> {
        let words = split_value(value);
        let is_malformed = words.is_empty() || words.len() > BORDER_PARTS;
        if is_malformed {
            return Err(format!("\"{value}\" is not \"<width> <style> <color>\""));
        }

        let mut line = Self::default();
        for word in &words {
            let lower = word.to_lowercase();
            if styles.contains(&lower.as_str()) {
                line.style = Some(lower);
            } else if let Some(width) = line_width(&lower) {
                line.width = Some(width);
            } else if let Some(color) = box_color(&lower) {
                line.color = Some(color);
            } else {
                return Err(format!(
                    "\"{word}\" is not a width, a style ({}) or a color",
                    styles.join(", ")
                ));
            }
        }

        Ok(line)
    }

    fn write(&self, side: &Side, object: &mut JsObject) {
        let default_width = self.style.as_ref().map(|_| MEDIUM);
        let width = if self.is_none() {
            Some(0.0)
        } else {
            self.width.or(default_width)
        };
        if let Some(width) = width {
            object.insert(side.width, WireValue::Number(width));
        }

        if let Some(color) = &self.color {
            object.insert(side.color, WireValue::Text(color.clone()));
        }
    }
}

/// `border`: a width, a style and a color for every side.
pub(crate) fn border(value: &str) -> Translation {
    let line = Line::read(value, LINE_STYLES)?;
    let mut object = JsObject::new();
    line.write(&ALL, &mut object);
    // A solid line is what a width alone draws, so it is left unsaid
    let is_silent = line.is_none() || line.style.as_deref() == Some(SOLID);
    if let Some(style) = line.style.filter(|_| !is_silent) {
        object.insert(ALL.style, WireValue::Text(style));
    }

    Ok(object)
}

// A side says its style even when it is solid: the whole box may have another.
fn sides(value: &str, written: &[Side]) -> Translation {
    let line = Line::read(value, LINE_STYLES)?;
    let style = line.style.as_deref().unwrap_or(SOLID);
    let mut object = JsObject::new();
    for side in written {
        line.write(side, &mut object);
        object.insert(side.style, text(style));
    }

    Ok(object)
}

macro_rules! translators {
    ($($name:ident = |$value:ident| $written:expr;)+) => {
        $(
            #[doc = concat!("`", stringify!($name), "`, with dashes.")]
            pub(crate) fn $name($value: &str) -> Translation {
                $written
            }
        )+
    };
}

translators! {
    border_top = |value| sides(value, &[TOP]);
    border_right = |value| sides(value, &[RIGHT]);
    border_bottom = |value| sides(value, &[BOTTOM]);
    border_left = |value| sides(value, &[LEFT]);
    border_block = |value| sides(value, &[TOP, BOTTOM]);
    border_inline = |value| sides(value, &[LEFT, RIGHT]);

    border_width = |value| WIDTHS.around(value, ALL.width, SIDE_WIDTHS);
    border_top_width = |value| WIDTHS.one(value, TOP.width);
    border_right_width = |value| WIDTHS.one(value, RIGHT.width);
    border_bottom_width = |value| WIDTHS.one(value, BOTTOM.width);
    border_left_width = |value| WIDTHS.one(value, LEFT.width);
    border_block_width = |value| WIDTHS.axis(value, [TOP.width, BOTTOM.width]);
    border_inline_width = |value| WIDTHS.axis(value, [LEFT.width, RIGHT.width]);

    border_style = |value| STYLES.around(value, ALL.style, SIDE_STYLES);
    border_top_style = |value| STYLES.one(value, TOP.style);
    border_right_style = |value| STYLES.one(value, RIGHT.style);
    border_bottom_style = |value| STYLES.one(value, BOTTOM.style);
    border_left_style = |value| STYLES.one(value, LEFT.style);
    border_block_style = |value| STYLES.axis(value, [TOP.style, BOTTOM.style]);
    border_inline_style = |value| STYLES.axis(value, [LEFT.style, RIGHT.style]);

    border_color = |value| COLORS.around(value, ALL.color, SIDE_COLORS);
    border_top_color = |value| COLORS.one(value, TOP.color);
    border_right_color = |value| COLORS.one(value, RIGHT.color);
    border_bottom_color = |value| COLORS.one(value, BOTTOM.color);
    border_left_color = |value| COLORS.one(value, LEFT.color);
    border_block_color = |value| COLORS.axis(value, [TOP.color, BOTTOM.color]);
    border_inline_color = |value| COLORS.axis(value, [LEFT.color, RIGHT.color]);
}
