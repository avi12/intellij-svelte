//! How a text breaks into lines, and where the lines sit.

use crate::javascript::number::{js_number, js_trim};
use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire;
use crate::values::translate::single;
use crate::values::translate::text::content::read_string;
use crate::values::translate::text::words::{
    choice, keys, length, one_of, text, unsupported, words_of,
};
use crate::values::value::split_value;
use crate::values::Translation;

const NORMAL: &str = "normal";
const AUTO: &str = "auto";
const NONE: &str = "none";
/// What the cascade reads by the style above; a text with none above starts its lines at `start`.
const MATCH_PARENT: &str = "match-parent";
const NOWRAP: &str = "nowrap";
const ELLIPSIS: &str = "\u{2026}";

/// The keywords `white-space` always had; the host reads what each means.
const TEXT_ALIGNS: &[&str] = &["start", "center", "end", "left", "right", "justify"];
const WHITE_SPACES: &[&str] = &[
    NORMAL,
    "pre-wrap",
    "pre",
    NOWRAP,
    "pre-line",
    "break-spaces",
];
const COLLAPSES: &[&str] = &[
    "collapse",
    "preserve",
    "preserve-breaks",
    "preserve-spaces",
    "break-spaces",
];
const WRAP_MODES: &[&str] = &["wrap", NOWRAP];
const WRAP_STYLES: &[&str] = &[AUTO, "stable", "balance", "pretty"];
const TRIMS: &[&[&str]] = &[&["discard-before"], &["discard-after"], &["discard-inner"]];
const TRIM_WORDS: &[&str] = &[NONE, "discard-before", "discard-after", "discard-inner"];
const OVERFLOW_WRAPS: &[&str] = &[NORMAL, "break-word", "anywhere"];
const WORD_BREAKS: &[&str] = &[NORMAL, "break-all", "keep-all", "break-word"];
const LINE_BREAKS: &[&str] = &[AUTO, "loose", NORMAL, "strict", "anywhere"];
const HYPHENS: &[&str] = &["manual", NONE, AUTO];
const LAST_ALIGNS: &[&str] = &[AUTO, "start", "end", "left", "right", "center", "justify"];
const JUSTIFIES: &[&str] = &[AUTO, NONE, "inter-word", "inter-character"];
const VERTICAL_ALIGNS: &[&str] = &[
    "baseline",
    "top",
    "middle",
    "bottom",
    "text-top",
    "text-bottom",
    "sub",
    "super",
];
const BOX_TRIMS: &[&str] = &[NONE, "trim-start", "trim-end", "trim-both"];
const OVER_EDGES: &[&str] = &["text", "cap", "ex"];
const UNDER_EDGES: &[&str] = &["text", "alphabetic"];
const HANGING: &[&[&str]] = &[&["first"], &["last"], &["force-end", "allow-end"]];
const HANGING_WORDS: &[&str] = &[NONE, "first", "last", "force-end", "allow-end"];
const AUTOSPACES: &[&[&str]] = &[&["ideograph-alpha"], &["ideograph-numeric"], &["insert"]];
const AUTOSPACE_WORDS: &[&str] = &[
    NORMAL,
    AUTO,
    "no-autospace",
    "ideograph-alpha",
    "ideograph-numeric",
    "insert",
];
const SPACING_TRIMS: &[&str] = &[NORMAL, "space-all", "space-first", "trim-start"];
const FITS: &[&str] = &[NONE, "grow", "shrink"];
const FIT_TARGETS: &[&str] = &["consistent", "per-line", "per-line-all"];
const MOST_LIMITS: usize = 3;

/// `white-space`: what the spaces and the line breaks of the text do.
pub(crate) fn white_space(value: &str) -> Translation {
    let legacy = one_of(WHITE_SPACES, wire::WHITE_SPACE, value);
    if legacy.is_ok() {
        return legacy;
    }

    let mut object = keys([(wire::WHITE_SPACE, WireValue::Null)]);
    let mut trims = Vec::new();
    let mut has = [false; 2];
    for part in split_value(value) {
        let collapse = choice(COLLAPSES, wire::WHITE_SPACE_COLLAPSE, &part);
        let mode = choice(WRAP_MODES, wire::TEXT_WRAP_MODE, &part);
        let [has_collapse, has_mode] = &mut has;
        if let Some(found) = collapse.ok().filter(|_| !*has_collapse) {
            object.assign(&found);
            *has_collapse = true;
        } else if let Some(found) = mode.ok().filter(|_| !*has_mode) {
            object.assign(&found);
            *has_mode = true;
        } else {
            trims.push(part);
        }
    }

    if !trims.is_empty() {
        let trim = white_space_trim(&trims.join(" "));
        object.assign(&trim.map_err(|_| unsupported(value, WHITE_SPACES))?);
    }

    Ok(object)
}

/// `white-space-collapse`.
pub(crate) fn white_space_collapse(value: &str) -> Translation {
    longhand(COLLAPSES, wire::WHITE_SPACE_COLLAPSE, value)
}

// The first keyword is sent too: it must win over what `white-space` said before it.
fn longhand(list: &[&'static str], key: &'static str, value: &str) -> Translation {
    one_of(list, key, value)
}

/// `white-space-trim`.
pub(crate) fn white_space_trim(value: &str) -> Translation {
    let words = if js_trim(value).eq_ignore_ascii_case(NONE) {
        return Ok(keys([(wire::WHITE_SPACE_TRIM, WireValue::Null)]));
    } else {
        words_of(TRIMS, value)
    };
    words
        .map(|words| keys([(wire::WHITE_SPACE_TRIM, text(words.join(" ")))]))
        .ok_or_else(|| unsupported(value, TRIM_WORDS))
}

/// `text-wrap-mode`.
pub(crate) fn text_wrap_mode(value: &str) -> Translation {
    longhand(WRAP_MODES, wire::TEXT_WRAP_MODE, value)
}

/// `text-wrap-style`.
pub(crate) fn text_wrap_style(value: &str) -> Translation {
    choice(WRAP_STYLES, wire::TEXT_WRAP_STYLE, value)
}

/// `text-wrap`: whether the lines wrap, and what makes a good break.
pub(crate) fn text_wrap(value: &str) -> Translation {
    let words = words_of(&[WRAP_MODES, WRAP_STYLES], value).ok_or_else(|| {
        let words: Vec<&str> = [WRAP_MODES, WRAP_STYLES].concat();
        unsupported(value, &words)
    })?;
    let mode = words.iter().find(|word| WRAP_MODES.contains(word));
    let style = words.iter().find(|word| WRAP_STYLES.contains(word));
    let mut object = text_wrap_mode(mode.copied().unwrap_or("wrap"))?;
    object.assign(&text_wrap_style(style.copied().unwrap_or(AUTO))?);
    Ok(object)
}

/// `overflow-wrap`, and `word-wrap`, its first name.
pub(crate) fn overflow_wrap(value: &str) -> Translation {
    choice(OVERFLOW_WRAPS, wire::OVERFLOW_WRAP, value)
}

/// `word-break`.
pub(crate) fn word_break(value: &str) -> Translation {
    choice(WORD_BREAKS, wire::WORD_BREAK, value)
}

/// `line-break`: how strict the rules of East Asian lines are.
pub(crate) fn line_break(value: &str) -> Translation {
    choice(LINE_BREAKS, wire::LINE_BREAK, value)
}

/// `hyphens`.
pub(crate) fn hyphens(value: &str) -> Translation {
    choice(HYPHENS, wire::HYPHENS, value)
}

/// `hyphenate-character`: what is shown where a word is broken.
pub(crate) fn hyphenate_character(value: &str) -> Translation {
    let value = js_trim(value);
    if value.eq_ignore_ascii_case(AUTO) {
        return Ok(keys([(wire::HYPHENATE_CHARACTER, WireValue::Null)]));
    }

    read_string(value)
        .filter(|(_, rest)| rest.is_empty())
        .map(|(written, _)| keys([(wire::HYPHENATE_CHARACTER, text(written))]))
        .ok_or_else(|| format!("\"{value}\" is not \"auto\" or a string"))
}

/// `hyphenate-limit-chars`: the shortest word, and the fewest letters before and after a break.
pub(crate) fn hyphenate_limit_chars(value: &str) -> Translation {
    let parts = split_value(&value.to_lowercase());
    let numbers = parts
        .iter()
        .map(|part| {
            let is_auto = part == AUTO;
            if is_auto {
                return Some(WireValue::Null);
            }

            let number = js_number(part);
            (number >= 0.0).then_some(WireValue::Number(number))
        })
        .collect::<Option<Vec<_>>>()
        .filter(|numbers| (1..=MOST_LIMITS).contains(&numbers.len()))
        .ok_or_else(|| format!("\"{value}\" is not one to three numbers or auto"))?;
    single(wire::HYPHENATE_LIMIT_CHARS, WireValue::Array(numbers))
}

fn whole(value: &str) -> Option<f64> {
    let number = js_number(js_trim(value));
    (number >= 1.0 && number.fract() == 0.0).then_some(number)
}

/// `hyphenate-limit-lines`: how many lines in a row may end in a broken word.
pub(crate) fn hyphenate_limit_lines(value: &str) -> Translation {
    if js_trim(value).eq_ignore_ascii_case("no-limit") {
        return Ok(keys([(wire::HYPHENATE_LIMIT_LINES, WireValue::Null)]));
    }

    let number = js_number(js_trim(value));
    let is_count = number >= 0.0;
    if is_count {
        return single(wire::HYPHENATE_LIMIT_LINES, WireValue::Number(number));
    }

    Err(format!("\"{value}\" is not \"no-limit\" or a number"))
}

/// `line-clamp`: the most lines shown, the last one cut short.
pub(crate) fn line_clamp(value: &str) -> Translation {
    if js_trim(value).eq_ignore_ascii_case(NONE) {
        return Ok(keys([(wire::LINE_CLAMP, WireValue::Null)]));
    }

    whole(value)
        .map(|lines| keys([(wire::LINE_CLAMP, WireValue::Number(lines))]))
        .ok_or_else(|| format!("\"{value}\" is not \"none\" or a number of lines"))
}

// What is shown where a line is cut: nothing for `clip`.
fn cut_mark(rest: &str) -> Option<(WireValue, &str)> {
    if let Some(after) = rest.strip_prefix("clip") {
        return Some((WireValue::Null, after));
    }

    if let Some(after) = rest.strip_prefix("ellipsis") {
        return Some((text(ELLIPSIS), after));
    }

    read_string(rest).map(|(mark, after)| (text(mark), after))
}

/// `text-overflow`: what ends a line that does not fit, or what starts and what ends it.
pub(crate) fn text_overflow(value: &str) -> Translation {
    let unreadable = || format!("\"{value}\" is not clip, ellipsis or a string, or two of them");
    let (first, rest) = cut_mark(js_trim(value)).ok_or_else(unreadable)?;
    let rest = js_trim(rest);
    if rest.is_empty() {
        return single(
            wire::TEXT_OVERFLOW,
            WireValue::Array(vec![WireValue::Null, first]),
        );
    }

    let (last, rest) = cut_mark(rest).ok_or_else(unreadable)?;
    if !js_trim(rest).is_empty() {
        return Err(unreadable());
    }

    single(wire::TEXT_OVERFLOW, WireValue::Array(vec![first, last]))
}

/// `text-align`: where the lines sit in the box.
pub(crate) fn text_align(value: &str) -> Translation {
    if js_trim(value).eq_ignore_ascii_case(MATCH_PARENT) {
        return single(wire::TEXT_ALIGN, text("start"));
    }

    one_of(TEXT_ALIGNS, wire::TEXT_ALIGN, value)
}

/// `text-align-last`: where the last line and a line before a break sit.
pub(crate) fn text_align_last(value: &str) -> Translation {
    if js_trim(value).eq_ignore_ascii_case(MATCH_PARENT) {
        return single(wire::TEXT_ALIGN_LAST, text("start"));
    }

    choice(LAST_ALIGNS, wire::TEXT_ALIGN_LAST, value)
}

/// `text-justify`: which gaps widen in a justified line.
pub(crate) fn text_justify(value: &str) -> Translation {
    choice(JUSTIFIES, wire::TEXT_JUSTIFY, value)
}

/// `vertical-align`: where the text sits in a taller box, or how far it is raised.
pub(crate) fn vertical_align(value: &str) -> Translation {
    if let Ok(found) = choice(VERTICAL_ALIGNS, wire::VERTICAL_ALIGN, value) {
        return Ok(found);
    }

    length(value)
        .map(|raise| keys([(wire::VERTICAL_ALIGN, raise.to_wire())]))
        .ok_or_else(|| unsupported(value, VERTICAL_ALIGNS))
}

/// `baseline-shift`: how far the text is raised or lowered.
pub(crate) fn baseline_shift(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let is_shift = matches!(lower.as_str(), "sub" | "super") || length(&lower).is_some();
    if is_shift {
        return vertical_align(&lower);
    }

    Err(unsupported(
        value,
        &["sub", "super", "a length", "a percentage"],
    ))
}

/// `text-box-trim`: whether the room above the first line and below the last goes.
pub(crate) fn text_box_trim(value: &str) -> Translation {
    choice(BOX_TRIMS, wire::TEXT_BOX_TRIM, value)
}

fn box_edge(value: &str) -> Option<WireValue> {
    let parts = split_value(&value.to_lowercase());
    let words: Vec<&str> = parts.iter().map(String::as_str).collect();
    let (over, under) = match words.as_slice() {
        [AUTO] => return Some(WireValue::Null),
        [edge @ ("cap" | "ex")] => (*edge, "text"),
        ["text"] => ("text", "text"),
        [over, under] => (*over, *under),
        _ => return None,
    };
    let is_edge = OVER_EDGES.contains(&over) && UNDER_EDGES.contains(&under);
    is_edge.then(|| text(format!("{over} {under}")))
}

/// `text-box-edge`: which line of the letters the trimming stops at.
pub(crate) fn text_box_edge(value: &str) -> Translation {
    box_edge(value)
        .map(|edge| keys([(wire::TEXT_BOX_EDGE, edge)]))
        .ok_or_else(|| {
            format!("\"{value}\" is not auto, or text, cap or ex, then text or alphabetic")
        })
}

/// `text-box`: which ends are trimmed, then up to what.
pub(crate) fn text_box(value: &str) -> Translation {
    if js_trim(value).eq_ignore_ascii_case(NORMAL) {
        return Ok(keys([
            (wire::TEXT_BOX_TRIM, WireValue::Null),
            (wire::TEXT_BOX_EDGE, WireValue::Null),
        ]));
    }

    let (trims, edges): (Vec<String>, Vec<String>) = split_value(value)
        .into_iter()
        .partition(|part| text_box_trim(part).is_ok());
    let trim = match trims.as_slice() {
        [] => "trim-both",
        [trim] => trim,
        _ => return Err(format!("\"{value}\" names two ends to trim")),
    };
    let mut object = text_box_trim(trim)?;
    let edge = if edges.is_empty() {
        AUTO.to_owned()
    } else {
        edges.join(" ")
    };
    object.assign(&text_box_edge(&edge)?);
    Ok(object)
}

/// `hanging-punctuation`: which marks hang outside the lines.
pub(crate) fn hanging_punctuation(value: &str) -> Translation {
    if js_trim(value).eq_ignore_ascii_case(NONE) {
        return Ok(keys([(wire::HANGING_PUNCTUATION, WireValue::Null)]));
    }

    words_of(HANGING, value)
        .map(|words| keys([(wire::HANGING_PUNCTUATION, text(words.join(" ")))]))
        .ok_or_else(|| unsupported(value, HANGING_WORDS))
}

/// `text-autospace`: the gap between ideographs and the letters and digits beside them.
pub(crate) fn text_autospace(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let is_alone = matches!(lower.as_str(), NORMAL | AUTO | "no-autospace");
    if is_alone {
        return single(wire::TEXT_AUTOSPACE, text(lower));
    }

    words_of(AUTOSPACES, value)
        .map(|words| keys([(wire::TEXT_AUTOSPACE, text(words.join(" ")))]))
        .ok_or_else(|| unsupported(value, AUTOSPACE_WORDS))
}

/// `text-spacing-trim`: the empty half of full-width punctuation.
pub(crate) fn text_spacing_trim(value: &str) -> Translation {
    one_of(SPACING_TRIMS, wire::TEXT_SPACING_TRIM, value)
}

/// `text-fit`: whether the letters grow or shrink until the lines fill the box.
pub(crate) fn text_fit(value: &str) -> Translation {
    let parts = split_value(&value.to_lowercase());
    let Some((mode, rest)) = parts.split_first() else {
        return Err(unsupported(value, FITS));
    };
    let is_readable = FITS.contains(&mode.as_str())
        && rest.iter().all(|part| {
            FIT_TARGETS.contains(&part.as_str()) || (part.ends_with('%') && length(part).is_some())
        });
    if !is_readable {
        return Err(unsupported(value, FITS));
    }

    let is_off = mode == NONE;
    if is_off {
        return Ok(keys([(wire::TEXT_FIT, WireValue::Null)]));
    }

    single(wire::TEXT_FIT, text(parts.join(" ")))
}

/// `text-size-adjust`: only a phone's browser enlarges text by itself, so there is nothing to undo.
pub(crate) fn text_size_adjust(value: &str) -> Translation {
    let lower = js_trim(value).to_lowercase();
    let is_readable = matches!(lower.as_str(), AUTO | NONE)
        || (lower.ends_with('%') && length(&lower).is_some_and(|share| !share.is_negative()));
    is_readable
        .then(JsObject::new)
        .ok_or_else(|| unsupported(value, &[AUTO, NONE, "a percentage"]))
}
