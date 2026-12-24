//! `grid-template-columns`, `grid-template-rows` and the tracks a grid adds by itself. Every track
//! is written out in one normal form: a repeat with a count as often as it says, the names of a line
//! as `[a b]`, and only a repeat that depends on the room is left for the host.

use crate::javascript::number::is_decimal;
use crate::javascript::object::WireValue;
use crate::values::evaluate::top_level_arguments;
use crate::values::read::length_percentage;
use crate::values::translate::grid::{call_of, is_name, NONE};
use crate::values::translate::{single, AUTO};
use crate::values::value::split_value;
use crate::values::Translation;

const SUBGRID: &str = "subgrid";
const REPEAT: &str = "repeat";
const FLEX_UNIT: &str = "fr";
const AUTO_REPEATS: [&str; 2] = ["auto-fill", "auto-fit"];
const CONTENT_SIZES: [&str; 3] = [AUTO, "min-content", "max-content"];
/// The most tracks a list is written out to: more is a mistake, and browsers stop as well.
const MAX_TRACKS: usize = 10_000;

const SUPPORTED: &str = "a length, a percentage, fr, auto, min-content, max-content, minmax(), fit-content(), repeat(), [line names] and subgrid";

#[derive(Clone, Copy, PartialEq, Eq)]
enum Kind {
    /// The names of a line.
    Names,
    /// A track whose size does not depend on what is in it.
    Fixed,
    /// Any other track.
    Sized,
    /// `repeat(auto-fill, ...)`.
    AutoRepeat,
}

struct Item {
    text: String,
    kind: Kind,
}

fn length(text: &str) -> Option<String> {
    length_percentage(text)
        .filter(|length| !length.is_negative())
        .map(|length| length.to_string())
}

fn flexible(text: &str) -> Option<String> {
    let amount = text.strip_suffix(FLEX_UNIT)?;
    is_decimal(amount, false).then(|| text.to_owned())
}

fn content_size(text: &str) -> Option<String> {
    CONTENT_SIZES.contains(&text).then(|| text.to_owned())
}

fn minmax(text: &str) -> Option<Item> {
    let inner = call_of(text, "minmax")?;
    let [least, most] = top_level_arguments(inner)[..] else {
        return None;
    };
    let (fixed_least, fixed_most) = (length(least), length(most));
    let is_fixed = fixed_least.is_some() || fixed_most.is_some();
    let least = fixed_least.or_else(|| content_size(least))?;
    let most = fixed_most
        .or_else(|| content_size(most))
        .or_else(|| flexible(most))?;
    Some(Item {
        text: format!("minmax({least}, {most})"),
        kind: if is_fixed { Kind::Fixed } else { Kind::Sized },
    })
}

/// One track.
fn track(written: &str) -> Option<Item> {
    let text = written.to_lowercase();
    if let Some(found) = length(&text) {
        return Some(Item {
            text: found,
            kind: Kind::Fixed,
        });
    }

    if let Some(limit) = call_of(&text, "fit-content") {
        return length(limit).map(|limit| Item {
            text: format!("fit-content({limit})"),
            kind: Kind::Sized,
        });
    }

    content_size(&text)
        .or_else(|| flexible(&text))
        .map(|text| Item {
            text,
            kind: Kind::Sized,
        })
        .or_else(|| minmax(&text))
}

fn line_names(part: &str) -> Option<Item> {
    let inner = part.strip_prefix('[')?.strip_suffix(']')?;
    let names: Vec<&str> = inner.split_whitespace().collect();
    names.iter().all(|name| is_name(name)).then(|| Item {
        text: format!("[{}]", names.join(" ")),
        kind: Kind::Names,
    })
}

fn unreadable(part: &str) -> String {
    format!("\"{part}\" is not supported (supported: {SUPPORTED})")
}

fn single_item(part: &str, is_subgrid: bool) -> Result<Item, String> {
    line_names(part)
        .or_else(|| track(part).filter(|_| !is_subgrid))
        .ok_or_else(|| unreadable(part))
}

// `repeat(3, 1fr [end])` written out; `repeat(auto-fill, 100px)` kept, its tracks in normal form.
fn repeated(part: &str, inner: &str, is_subgrid: bool) -> Result<Vec<Item>, String> {
    let (count, tracks) = inner.split_once(',').ok_or_else(|| unreadable(part))?;
    let count = count.trim().to_lowercase();
    let once = || {
        split_value(tracks)
            .iter()
            .map(|item| single_item(item, is_subgrid))
            .collect::<Result<Vec<_>, _>>()
    };
    let items = once()?;
    let has_track = is_subgrid || items.iter().any(|item| item.kind != Kind::Names);
    if !has_track {
        return Err(unreadable(part));
    }

    if AUTO_REPEATS.contains(&count.as_str()) {
        let is_fixed = items.iter().all(|item| item.kind != Kind::Sized);
        if !is_fixed {
            return Err(format!(
                "\"{part}\" cannot be counted: each of its tracks needs a length or a percentage (as in minmax(100px, 1fr))"
            ));
        }

        let texts: Vec<String> = items.into_iter().map(|item| item.text).collect();
        return Ok(vec![Item {
            text: format!("repeat({count}, {})", texts.join(" ")),
            kind: Kind::AutoRepeat,
        }]);
    }

    let times = count
        .parse::<usize>()
        .ok()
        .filter(|times| *times > 0)
        .ok_or_else(|| unreadable(part))?;
    let is_too_long = times.saturating_mul(items.len()) > MAX_TRACKS;
    if is_too_long {
        return Err(format!("\"{part}\" is more than {MAX_TRACKS} tracks"));
    }

    let mut written = items;
    for _ in 1..times {
        written.extend(once()?);
    }

    Ok(written)
}

/// The items of a track list, as the host reads them.
pub(super) fn track_list(value: &str) -> Result<Vec<String>, String> {
    let parts = split_value(value);
    let is_subgrid = parts
        .first()
        .is_some_and(|part| part.eq_ignore_ascii_case(SUBGRID));
    let mut items = Vec::new();
    for part in parts.iter().skip(usize::from(is_subgrid)) {
        match call_of(part, REPEAT) {
            Some(inner) => items.extend(repeated(part, inner, is_subgrid)?),
            None => items.push(single_item(part, is_subgrid)?),
        }
    }

    let count_of = |kind: Kind| items.iter().filter(|item| item.kind == kind).count();
    let repeats = count_of(Kind::AutoRepeat);
    let is_uncountable = repeats > 1 || (repeats == 1 && !is_subgrid && count_of(Kind::Sized) > 0);
    if is_uncountable {
        return Err(format!(
            "\"{value}\" cannot be counted: beside one auto-fill or auto-fit, every track needs a length or a percentage (as in minmax(100px, 1fr))"
        ));
    }

    let has_track = is_subgrid || items.iter().any(|item| item.kind != Kind::Names);
    if !has_track {
        return Err(format!("\"{value}\" gives no track"));
    }

    let texts = items.into_iter().map(|item| item.text);
    Ok(is_subgrid
        .then(|| SUBGRID.to_owned())
        .into_iter()
        .chain(texts)
        .collect())
}

/// `grid-template-columns` and `grid-template-rows`; `none` takes the tracks out.
pub(crate) fn grid_tracks(key: &'static str, value: &str) -> Translation {
    if value.trim().eq_ignore_ascii_case(NONE) {
        return single(key, WireValue::Null);
    }

    single(key, WireValue::List(track_list(value)?))
}

/// The tracks of `grid-auto-columns` and `grid-auto-rows`, used again and again.
pub(super) fn auto_track_list(value: &str) -> Result<Vec<String>, String> {
    let tracks = split_value(value)
        .iter()
        .map(|part| {
            track(part).map(|item| item.text).ok_or_else(|| {
                format!("\"{part}\" is not supported (supported: a length, a percentage, fr, auto, min-content, max-content, minmax() and fit-content())")
            })
        })
        .collect::<Result<Vec<_>, _>>()?;
    if tracks.is_empty() {
        return Err(format!("\"{value}\" gives no track"));
    }

    Ok(tracks)
}

/// `grid-auto-columns` and `grid-auto-rows`.
pub(crate) fn grid_auto_tracks(key: &'static str, value: &str) -> Translation {
    single(key, WireValue::List(auto_track_list(value)?))
}

/// Whether a part of `grid-template` is a size, such as the height after a row of names.
pub(super) fn track_text(part: &str) -> Option<String> {
    track(part).map(|item| item.text)
}

/// A part of `grid-template` that names a line.
pub(super) fn names_text(part: &str) -> Option<String> {
    line_names(part).map(|item| item.text)
}
