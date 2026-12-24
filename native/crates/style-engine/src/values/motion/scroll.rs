//! What drives an animation in place of time: `animation-timeline`, the timelines an element names
//! with `scroll-timeline` and `view-timeline`, and the part of one an animation runs over.

use crate::javascript::number::js_trim;
use crate::javascript::object::{JsObject, WireValue};
use crate::values::evaluate::top_level_arguments;
use crate::values::keys::wire;
use crate::values::motion::list::{each, keyword_in, keyword_value, listed};
use crate::values::motion::NONE;
use crate::values::read::length_percentage;
use crate::values::value::split_value;
use crate::values::Translation;

const AUTO: &str = "auto";
const ALL: &str = "all";
const NORMAL: &str = "normal";
const BLOCK: &str = "block";
const NEAREST: &str = "nearest";
const NAME_PREFIX: &str = "--";
const AXES: [&str; 4] = [BLOCK, "inline", "x", "y"];
const SCROLLERS: [&str; 3] = [NEAREST, "root", "self"];
const RANGES: [&str; 7] = [
    "cover",
    "contain",
    "entry",
    "exit",
    "entry-crossing",
    "exit-crossing",
    "scroll",
];
/// The most lengths an inset takes: one for each end.
const INSET_ENDS: usize = 2;
/// `0%` of a named range starts it and `100%` ends it.
const WHOLE: &str = "100%";

/// The name of a part of a scroll timeline, `None` for any other text.
pub(crate) fn range_name(text: &str) -> Option<&'static str> {
    keyword_in(&RANGES, text)
}

pub(crate) fn text(value: &str) -> WireValue {
    WireValue::Text(value.to_owned())
}

pub(crate) fn object(entries: Vec<(&'static str, WireValue)>) -> JsObject {
    let mut found = JsObject::new();
    for (key, value) in entries {
        found.insert(key, value);
    }

    found
}

/// `--name`, whose case counts.
pub(crate) fn dashed_name(word: &str) -> Option<WireValue> {
    let is_name = word.len() > NAME_PREFIX.len() && word.starts_with(NAME_PREFIX);
    is_name.then(|| text(word))
}

/// `none` or `--name`.
pub(crate) fn optional_name(word: &str) -> Option<WireValue> {
    if word.eq_ignore_ascii_case(NONE) {
        return Some(WireValue::Null);
    }

    dashed_name(word)
}

fn length(word: &str) -> Option<WireValue> {
    length_percentage(word).map(|length| length.to_wire())
}

fn inset_end(word: &str) -> Option<WireValue> {
    if word.eq_ignore_ascii_case(AUTO) {
        return Some(text(AUTO));
    }

    length(word)
}

fn inset_of(words: &[String]) -> Option<WireValue> {
    let is_count = (1..=INSET_ENDS).contains(&words.len());
    let start = inset_end(words.first()?)?;
    let end = words
        .get(1)
        .map_or(Some(start.clone()), |word| inset_end(word))?;
    is_count.then(|| WireValue::Object(object(vec![("start", start), ("end", end)])))
}

fn tagged(kind: &str, entries: Vec<(&'static str, WireValue)>) -> WireValue {
    let mut found = object(vec![("kind", text(kind))]);
    found.assign(&object(entries));
    WireValue::Object(found)
}

fn scroll_call(inner: &str) -> Option<WireValue> {
    let mut scroller = None;
    let mut axis = None;
    for word in split_value(inner) {
        let as_scroller = keyword_in(&SCROLLERS, &word).filter(|_| scroller.is_none());
        let as_axis = keyword_in(&AXES, &word).filter(|_| axis.is_none());
        if as_scroller.is_some() {
            scroller = as_scroller;
        } else {
            axis = Some(as_axis?);
        }
    }

    Some(tagged(
        "scroll",
        vec![
            ("scroller", text(scroller.unwrap_or(NEAREST))),
            ("axis", text(axis.unwrap_or(BLOCK))),
        ],
    ))
}

fn view_call(inner: &str) -> Option<WireValue> {
    let mut axis = None;
    let mut insets = Vec::new();
    for word in split_value(inner) {
        let as_axis = keyword_in(&AXES, &word).filter(|_| axis.is_none());
        if as_axis.is_some() {
            axis = as_axis;
        } else {
            insets.push(word);
        }
    }

    let mut entries = vec![("axis", text(axis.unwrap_or(BLOCK)))];
    if !insets.is_empty() {
        entries.push(("inset", inset_of(&insets)?));
    }

    Some(tagged("view", entries))
}

/// One timeline: `auto`, `none`, a name, `scroll()` or `view()`.
pub(crate) fn timeline_value(item: &str) -> Option<WireValue> {
    let written = js_trim(item);
    if let Some(keyword) = keyword_value(&[AUTO, NONE], written) {
        return Some(keyword);
    }

    if let Some(name) = dashed_name(written) {
        return Some(tagged("named", vec![("name", name)]));
    }

    let (name, inner) = written.strip_suffix(')')?.split_once('(')?;
    match name.to_lowercase().as_str() {
        "scroll" => scroll_call(inner),
        "view" => view_call(inner),
        _ => None,
    }
}

/// `animation-timeline`.
pub(crate) fn animation_timeline(value: &str) -> Translation {
    each(
        wire::ANIMATION_TIMELINE,
        value,
        "auto, none, a --name, scroll() or view()",
        timeline_value,
    )
}

/// `scroll-timeline-name`.
pub(crate) fn scroll_timeline_name(value: &str) -> Translation {
    each(
        wire::SCROLL_TIMELINE_NAME,
        value,
        "none or a --name",
        optional_name,
    )
}

fn axis_of(key: &'static str, value: &str) -> Translation {
    each(key, value, &AXES.join(", "), |item| {
        keyword_value(&AXES, item)
    })
}

/// `scroll-timeline-axis`.
pub(crate) fn scroll_timeline_axis(value: &str) -> Translation {
    axis_of(wire::SCROLL_TIMELINE_AXIS, value)
}

/// `view-timeline-name`.
pub(crate) fn view_timeline_name(value: &str) -> Translation {
    each(
        wire::VIEW_TIMELINE_NAME,
        value,
        "none or a --name",
        optional_name,
    )
}

/// `view-timeline-axis`.
pub(crate) fn view_timeline_axis(value: &str) -> Translation {
    axis_of(wire::VIEW_TIMELINE_AXIS, value)
}

/// `view-timeline-inset`.
pub(crate) fn view_timeline_inset(value: &str) -> Translation {
    each(
        wire::VIEW_TIMELINE_INSET,
        value,
        "auto, or one or two lengths or percentages",
        |item| inset_of(&split_value(item)),
    )
}

#[derive(Default)]
struct NamedTimeline {
    name: Option<WireValue>,
    axis: Option<WireValue>,
    insets: Vec<String>,
}

fn named_timeline(item: &str) -> NamedTimeline {
    let mut found = NamedTimeline::default();
    for word in split_value(item) {
        let as_name = optional_name(&word).filter(|_| found.name.is_none());
        let as_axis = keyword_value(&AXES, &word).filter(|_| found.axis.is_none());
        if as_name.is_some() {
            found.name = as_name;
        } else if as_axis.is_some() {
            found.axis = as_axis;
        } else {
            found.insets.push(word);
        }
    }

    found
}

// The names and the axes of a shorthand's items, in two columns.
fn name_columns(items: &[NamedTimeline]) -> (WireValue, WireValue) {
    let names = items
        .iter()
        .map(|item| item.name.clone().unwrap_or(WireValue::Null));
    let axes = items
        .iter()
        .map(|item| item.axis.clone().unwrap_or_else(|| text(BLOCK)));
    (listed(names.collect()), listed(axes.collect()))
}

/// `scroll-timeline`: a name and an axis.
pub(crate) fn scroll_timeline(value: &str) -> Translation {
    let items: Vec<NamedTimeline> = top_level_arguments(value)
        .into_iter()
        .map(named_timeline)
        .collect();
    let is_malformed = items.iter().any(|item| !item.insets.is_empty());
    if is_malformed {
        return Err(format!(
            "\"{value}\" is not none, or a --name and an axis ({})",
            AXES.join(", ")
        ));
    }

    let (names, axes) = name_columns(&items);
    Ok(object(vec![
        (wire::SCROLL_TIMELINE_NAME, names),
        (wire::SCROLL_TIMELINE_AXIS, axes),
    ]))
}

/// `view-timeline`: a name, an axis and an inset.
pub(crate) fn view_timeline(value: &str) -> Translation {
    let items: Vec<NamedTimeline> = top_level_arguments(value)
        .into_iter()
        .map(named_timeline)
        .collect();
    let mut insets = Vec::new();
    for item in &items {
        let inset = if item.insets.is_empty() {
            inset_of(&[AUTO.to_owned()])
        } else {
            inset_of(&item.insets)
        };
        insets.push(inset.ok_or_else(|| {
            format!("\"{value}\" is not none, or a --name, an axis and an inset")
        })?);
    }

    let (names, axes) = name_columns(&items);
    Ok(object(vec![
        (wire::VIEW_TIMELINE_NAME, names),
        (wire::VIEW_TIMELINE_AXIS, axes),
        (wire::VIEW_TIMELINE_INSET, listed(insets)),
    ]))
}

/// Reads `none`, `all` or names: which names the elements below share.
pub(crate) fn scope(key: &'static str, value: &str) -> Translation {
    let alone = keyword_in(&[NONE, ALL], value);
    let names = match alone {
        Some(NONE) => WireValue::Null,
        Some(_) => text(ALL),
        None => return each(key, value, "none, all or --names", dashed_name),
    };
    Ok(object(vec![(key, names)]))
}

/// `timeline-scope`.
pub(crate) fn timeline_scope(value: &str) -> Translation {
    scope(wire::TIMELINE_SCOPE, value)
}

// The end of a range at the front of the words, and how many words it takes.
fn range_end(words: &[String]) -> Option<(WireValue, usize)> {
    let first = words.first()?;
    if first.eq_ignore_ascii_case(NORMAL) {
        return Some((text(NORMAL), 1));
    }

    let Some(name) = range_name(first) else {
        return Some((WireValue::Object(object(vec![("at", length(first)?)])), 1));
    };
    let mut entries = vec![("range", text(name))];
    let place = words.get(1).and_then(|word| length(word));
    let count = if place.is_some() { 2 } else { 1 };
    entries.extend(place.map(|place| ("at", place)));
    Some((WireValue::Object(object(entries)), count))
}

/// One end of a range: `normal`, a place, or a part of the timeline and a place in it.
pub(crate) fn range_value(item: &str) -> Option<WireValue> {
    let words = split_value(item);
    let (end, count) = range_end(&words)?;
    (count == words.len()).then_some(end)
}

/// Both ends of a range. An end left out is the end of the part the start is in.
pub(crate) fn range_pair(item: &str) -> Option<(WireValue, WireValue)> {
    let words = split_value(item);
    let (start, taken) = range_end(&words)?;
    let rest = words.get(taken..)?;
    if !rest.is_empty() {
        let (end, count) = range_end(rest)?;
        return (count == rest.len()).then_some((start, end));
    }

    let end = match words.first().and_then(|first| range_name(first)) {
        Some(name) => WireValue::Object(object(vec![("range", text(name)), ("at", text(WHOLE))])),
        None => text(NORMAL),
    };
    Some((start, end))
}

pub(crate) const RANGE_FORM: &str =
    "normal, a length or a percentage, or a part of the timeline (cover, contain, entry, exit, entry-crossing, exit-crossing, scroll) and a place in it";

/// `animation-range-start`.
pub(crate) fn animation_range_start(value: &str) -> Translation {
    each(wire::ANIMATION_RANGE_START, value, RANGE_FORM, range_value)
}

/// `animation-range-end`.
pub(crate) fn animation_range_end(value: &str) -> Translation {
    each(wire::ANIMATION_RANGE_END, value, RANGE_FORM, range_value)
}

/// Reads a range shorthand into the keys of its two ends.
pub(crate) fn ranges(
    keys: [&'static str; 2],
    value: &str,
    read: impl Fn(&str) -> Option<(WireValue, WireValue)>,
) -> Translation {
    let mut starts = Vec::new();
    let mut ends = Vec::new();
    for item in top_level_arguments(value) {
        let (start, end) =
            read(item).ok_or_else(|| format!("\"{item}\" is not one or two of {RANGE_FORM}"))?;
        starts.push(start);
        ends.push(end);
    }

    let [start_key, end_key] = keys;
    Ok(object(vec![
        (start_key, listed(starts)),
        (end_key, listed(ends)),
    ]))
}

/// `animation-range`.
pub(crate) fn animation_range(value: &str) -> Translation {
    ranges(
        [wire::ANIMATION_RANGE_START, wire::ANIMATION_RANGE_END],
        value,
        range_pair,
    )
}
