//! Gap decorations: the lines a flex, grid or multi-column panel draws in its gaps (`column-rule`,
//! `row-rule` and `rule`, their lists, where they break and how far they reach).

use crate::javascript::number::js_trim;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire;
use crate::values::read::{length_percentage, line_width};
use crate::values::top_level_arguments;
use crate::values::translate::boxes::background::{box_color, CURRENT_COLOR};
use crate::values::translate::boxes::borders::{Line, LINE_STYLES};
use crate::values::translate::grid::{call_of, split_slashes};
use crate::values::translate::keyword;
use crate::values::translate::MAX_GAP_VALUES;
use crate::values::value::split_value;
use crate::values::Translation;

const REPEAT: &str = "repeat";
const AUTO: &str = "auto";
const OVERLAP_JOIN: &str = "overlap-join";
const NONE: &str = "none";
/// What `medium` is, the width of a rule that names none.
const MEDIUM: f64 = 3.0;
/// The most gaps a list is written out for.
const MAX_LINES: usize = 1000;

pub(crate) const RULE_BREAKS: &[&str] = &[NONE, "normal", "intersection"];
pub(crate) const RULE_VISIBILITIES: &[&str] = &["all", "around", "between", "normal"];
pub(crate) const RULE_OVERLAPS: &[&str] = &["row-over-column", "column-over-row"];

/// The keys of the lines between columns, or between rows.
#[derive(Clone, Copy)]
pub(crate) struct Gutter {
    width: &'static str,
    style: &'static str,
    color: &'static str,
}

pub(crate) const COLUMN: Gutter = Gutter {
    width: wire::COLUMN_RULE_WIDTH,
    style: wire::COLUMN_RULE_STYLE,
    color: wire::COLUMN_RULE_COLOR,
};

pub(crate) const ROW: Gutter = Gutter {
    width: wire::ROW_RULE_WIDTH,
    style: wire::ROW_RULE_STYLE,
    color: wire::ROW_RULE_COLOR,
};

/// One value for each gap in turn; `filler` is what `repeat(auto, ...)` fills the middle with, and
/// where it goes.
struct Lines<T> {
    values: Vec<T>,
    filler: Option<(usize, Vec<T>)>,
}

impl<T> Lines<T> {
    fn write(&self, value_of: impl Fn(&T) -> WireValue) -> WireValue {
        let list = |items: &[T]| WireValue::Array(items.iter().map(&value_of).collect());
        let Some((position, filler)) = &self.filler else {
            return list(&self.values);
        };

        let (before, after) = self.values.split_at((*position).min(self.values.len()));
        let mut object = JsObject::new();
        object.insert("before", list(before));
        object.insert("repeat", list(filler));
        object.insert("after", list(after));
        WireValue::Object(object)
    }
}

// `red, repeat(2, blue, green)`: every entry, a counted repeat as often as it says
fn lines<T: Clone>(
    value: &str,
    read: impl Fn(&str) -> Result<T, String>,
) -> Result<Lines<T>, String> {
    let mut found = Lines {
        values: Vec::new(),
        filler: None,
    };
    for entry in top_level_arguments(value) {
        let Some(inner) = call_of(entry, REPEAT) else {
            found.values.push(read(entry)?);
            continue;
        };

        let malformed = || {
            format!("\"{entry}\" is not \"repeat(<count or auto>, <line>, ...)\", with auto once at most")
        };
        let (count, rest) = inner.split_once(',').ok_or_else(malformed)?;
        let items = top_level_arguments(rest)
            .into_iter()
            .map(&read)
            .collect::<Result<Vec<_>, _>>()?;
        if js_trim(count).eq_ignore_ascii_case(AUTO) {
            let is_second = found.filler.is_some();
            if is_second {
                return Err(malformed());
            }

            found.filler = Some((found.values.len(), items));
            continue;
        }

        let times = js_trim(count)
            .parse::<usize>()
            .ok()
            .filter(|times| (1..=MAX_LINES).contains(times))
            .ok_or_else(malformed)?;
        for _ in 0..times {
            found.values.extend(items.iter().cloned());
        }
    }

    Ok(found)
}

fn width(text: &str) -> Result<f64, String> {
    line_width(&text.to_lowercase())
        .ok_or_else(|| format!("\"{text}\" is not a width (thin, medium, thick or a length)"))
}

fn style(text: &str) -> Result<String, String> {
    let lower = text.to_lowercase();
    if LINE_STYLES.contains(&lower.as_str()) {
        return Ok(lower);
    }

    Err(format!(
        "\"{text}\" is not supported (supported: {})",
        LINE_STYLES.join(", ")
    ))
}

fn color(text: &str) -> Result<String, String> {
    box_color(text).ok_or_else(|| format!("\"{text}\" is not a color"))
}

fn on_each(
    gutters: &[Gutter],
    key_of: impl Fn(&Gutter) -> &'static str,
    written: &WireValue,
) -> JsObject {
    let mut object = JsObject::new();
    for gutter in gutters {
        object.insert(key_of(gutter), written.clone());
    }

    object
}

fn word(text: &str) -> WireValue {
    WireValue::Text(text.to_owned())
}

/// `column-rule-width`, `row-rule-width` and `rule-width`: a width for each gap in turn.
pub(crate) fn rule_width(gutters: &[Gutter], value: &str) -> Translation {
    let written = lines(value, width)?.write(|width| WireValue::Number(*width));
    Ok(on_each(gutters, |gutter| gutter.width, &written))
}

/// `column-rule-style`, `row-rule-style` and `rule-style`.
pub(crate) fn rule_style(gutters: &[Gutter], value: &str) -> Translation {
    let written = lines(value, style)?.write(|style| word(style));
    Ok(on_each(gutters, |gutter| gutter.style, &written))
}

/// `column-rule-color`, `row-rule-color` and `rule-color`.
pub(crate) fn rule_color(gutters: &[Gutter], value: &str) -> Translation {
    let written = lines(value, color)?.write(|color| word(color));
    Ok(on_each(gutters, |gutter| gutter.color, &written))
}

/// `column-rule`, `row-rule` and `rule`: a width, a style and a color for each gap in turn.
pub(crate) fn rule(gutters: &[Gutter], value: &str) -> Translation {
    let found = lines(value, |entry| {
        let line = Line::read(entry, LINE_STYLES)?;
        Ok((
            line.width.unwrap_or(MEDIUM),
            line.style.unwrap_or_else(|| NONE.to_owned()),
            line.color.unwrap_or_else(|| CURRENT_COLOR.to_owned()),
        ))
    })?;
    let widths = found.write(|(width, _, _)| WireValue::Number(*width));
    let styles = found.write(|(_, style, _)| word(style));
    let colors = found.write(|(_, _, color)| word(color));
    let mut object = on_each(gutters, |gutter| gutter.width, &widths);
    object.assign(&on_each(gutters, |gutter| gutter.style, &styles));
    object.assign(&on_each(gutters, |gutter| gutter.color, &colors));
    Ok(object)
}

/// A keyword of the columns' lines, the rows', or both.
pub(crate) fn rule_keyword(keys: &[&'static str], words: &[&str], value: &str) -> Translation {
    let mut object = JsObject::new();
    for key in keys {
        object.assign(&keyword(words, key, value)?);
    }

    Ok(object)
}

fn inset(text: &str) -> Result<WireValue, String> {
    let lower = text.to_lowercase();
    let is_joined = lower == OVERLAP_JOIN;
    if is_joined {
        return Ok(WireValue::Text(lower));
    }

    length_percentage(&lower)
        .map(|length| length.to_wire())
        .ok_or_else(|| {
            format!("\"{text}\" is not supported (supported: a length, a percentage of the gap it crosses, overlap-join)")
        })
}

/// One inset written to every key: `column-rule-inset-start` sets the start of both kinds of end.
pub(crate) fn rule_inset(keys: &[&'static str], value: &str) -> Translation {
    let written = inset(js_trim(value))?;
    let mut object = JsObject::new();
    for key in keys {
        object.insert(*key, written.clone());
    }

    Ok(object)
}

fn inset_pair(value: &str) -> Result<[WireValue; 2], String> {
    let words = split_value(value);
    let is_malformed = words.is_empty() || words.len() > MAX_GAP_VALUES;
    if is_malformed {
        return Err(format!("\"{value}\" is not one or two insets"));
    }

    let start = inset(words.first().map_or("", String::as_str))?;
    let end = words
        .get(1)
        .map_or_else(|| Ok(start.clone()), |word| inset(word))?;
    Ok([start, end])
}

/// The insets at the start and the end of a line: `column-rule-inset-cap` and its like. `keys` are
/// pairs, each written the same.
pub(crate) fn rule_inset_ends(keys: &[[&'static str; 2]], value: &str) -> Translation {
    let [start, end] = inset_pair(value)?;
    let mut object = JsObject::new();
    for [start_key, end_key] in keys {
        object.insert(*start_key, start.clone());
        object.insert(*end_key, end.clone());
    }

    Ok(object)
}

/// `column-rule-inset` and its like: the insets where nothing crosses the line, then after a slash
/// those where another line does.
pub(crate) fn rule_insets(
    caps: &[[&'static str; 2]],
    junctions: &[[&'static str; 2]],
    value: &str,
) -> Translation {
    let parts = split_slashes(value);
    let is_malformed = parts.len() > MAX_GAP_VALUES;
    if is_malformed {
        return Err(format!("\"{value}\" has more than one slash"));
    }

    let cap = parts.first().copied().unwrap_or_default();
    let junction = parts.get(1).copied().unwrap_or(cap);
    let mut object = rule_inset_ends(caps, cap)?;
    object.assign(&rule_inset_ends(junctions, junction)?);
    Ok(object)
}
