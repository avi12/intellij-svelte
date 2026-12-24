//! `position-area`: the cells around an anchor a positioned element goes into, as two words the
//! host reads: where it is down the surface, then across it.

use crate::javascript::object::WireValue;
use crate::values::translate::MAX_GAP_VALUES;
use crate::values::value::split_value;

const CENTER: &str = "center";
const SPAN_ALL: &str = "span-all";
const SPAN: &str = "span-";
const SELF: &str = "self-";

/// The axis a word is about, as far as it says.
#[derive(Clone, Copy, PartialEq, Eq)]
enum About {
    Down,
    Across,
    Either,
}

/// Words that mix only with their own kind, as the grammar has them.
#[derive(Clone, Copy, PartialEq, Eq)]
enum Family {
    Physical,
    Logical,
    LogicalSelf,
    Bare,
    BareSelf,
    /// `center` and `span-all` go with any.
    Any,
}

struct Word {
    about: About,
    family: Family,
    is_span: bool,
    /// `start`, `end`, `left`, `right`, `self-start`, `self-end`, `center` or `all`.
    side: &'static str,
}

fn word_of(text: &str) -> Option<Word> {
    let is_center = text == CENTER;
    let is_whole = text == SPAN_ALL;
    let is_either = is_center || is_whole;
    if is_either {
        return Some(Word {
            about: About::Either,
            family: Family::Any,
            is_span: is_whole,
            side: if is_center { CENTER } else { "all" },
        });
    }

    let is_span = text.starts_with(SPAN);
    let rest = text.strip_prefix(SPAN).unwrap_or(text);
    let is_self = rest.starts_with(SELF);
    let rest = rest.strip_prefix(SELF).unwrap_or(rest);
    let (about, family, side) = match (rest, is_self) {
        ("left", false) => (About::Across, Family::Physical, "left"),
        ("right", false) => (About::Across, Family::Physical, "right"),
        ("top", false) | ("y-start", _) => (About::Down, Family::Physical, "start"),
        ("bottom", false) | ("y-end", _) => (About::Down, Family::Physical, "end"),
        ("x-start", _) => (About::Across, Family::Physical, start_of(is_self)),
        ("x-end", _) => (About::Across, Family::Physical, end_of(is_self)),
        ("block-start", _) => (About::Down, logical(is_self), "start"),
        ("block-end", _) => (About::Down, logical(is_self), "end"),
        ("inline-start", _) => (About::Across, logical(is_self), start_of(is_self)),
        ("inline-end", _) => (About::Across, logical(is_self), end_of(is_self)),
        ("start", _) => (About::Either, bare(is_self), start_of(is_self)),
        ("end", _) => (About::Either, bare(is_self), end_of(is_self)),
        _ => return None,
    };
    Some(Word {
        about,
        family,
        is_span,
        side,
    })
}

const fn logical(is_self: bool) -> Family {
    if is_self {
        Family::LogicalSelf
    } else {
        Family::Logical
    }
}

const fn bare(is_self: bool) -> Family {
    if is_self {
        Family::BareSelf
    } else {
        Family::Bare
    }
}

const fn start_of(is_self: bool) -> &'static str {
    if is_self {
        "self-start"
    } else {
        "start"
    }
}

const fn end_of(is_self: bool) -> &'static str {
    if is_self {
        "self-end"
    } else {
        "end"
    }
}

impl Word {
    // Down the surface an element's own start is its top, whichever way its text runs
    fn write(&self, is_down: bool) -> String {
        let side = match (is_down, self.side) {
            (true, "self-start") => "start",
            (true, "self-end") => "end",
            (_, side) => side,
        };
        if self.is_span {
            format!("{SPAN}{side}")
        } else {
            side.to_owned()
        }
    }

    fn mixes_with(&self, other: &Self) -> bool {
        self.family == other.family || self.family == Family::Any || other.family == Family::Any
    }
}

/// Reads the area as `[down, across]`, or `None` for words that do not go together.
pub(crate) fn position_area(value: &str) -> Option<WireValue> {
    let parts = split_value(&value.to_lowercase());
    let is_countable = (1..=MAX_GAP_VALUES).contains(&parts.len());
    if !is_countable {
        return None;
    }

    let words = parts
        .iter()
        .map(|part| word_of(part))
        .collect::<Option<Vec<_>>>()?;
    let pair = |down: String, across: String| Some(WireValue::List(vec![down, across]));
    match &words[..] {
        [only] => match only.about {
            About::Down => pair(only.write(true), SPAN_ALL.to_owned()),
            About::Across => pair(SPAN_ALL.to_owned(), only.write(false)),
            About::Either => pair(only.write(true), only.write(false)),
        },
        [first, second] if first.mixes_with(second) => match (first.about, second.about) {
            (About::Down, About::Down) | (About::Across, About::Across) => None,
            (About::Across, _) | (_, About::Down) => pair(second.write(true), first.write(false)),
            _ => pair(first.write(true), second.write(false)),
        },
        _ => None,
    }
}
