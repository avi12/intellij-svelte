//! `@keyframes`: the steps of an animation, placed on its whole run or on a part of a scroll
//! timeline (`entry 25%`).

use crate::javascript::number::{is_decimal, js_number, js_trim};
use crate::stylesheet::declarations::{cut, find_from, parse_declarations, Declaration};
use crate::stylesheet::parse::block_end;
use crate::syntax::split_list;
use crate::values::motion::range_name;

const RULES: [&str; 2] = ["@keyframes", "@-webkit-keyframes"];
const FULL_PERCENT: f64 = 100.0;

/// One step of a `@keyframes` rule.
#[derive(Debug, Clone)]
pub struct Keyframe {
    /// How far through the animation, or through `range`, 0 to 100.
    pub offset: f64,
    /// The part of a view timeline the offset is of; `None` for the whole run.
    pub range: Option<String>,
    /// What the step sets.
    pub declarations: Vec<Declaration>,
}

/// The name a `@keyframes` rule gives, quotes taken off; `None` for any other rule.
pub(crate) fn keyframes_name(prelude: &str) -> Option<&str> {
    let (rule, name) = prelude
        .split_once(char::is_whitespace)
        .unwrap_or((prelude, ""));
    let is_keyframes = RULES.iter().any(|known| rule.eq_ignore_ascii_case(known));
    is_keyframes.then(|| js_trim(name).trim_matches(['"', '\'']))
}

fn percentage(text: &str) -> Option<f64> {
    let share = js_trim(text.strip_suffix('%')?);
    let is_empty = share.is_empty();
    let is_number = is_empty || is_decimal(share, true);
    is_number.then(|| if is_empty { 0.0 } else { js_number(share) })
}

// A step's selector (`from`, `to`, `40%`, `entry 40%`): the part of the run and the offset in it.
fn place_of(selector: &str) -> Option<(Option<&'static str>, f64)> {
    let lower = js_trim(selector).to_lowercase();
    if let Some((name, share)) = lower.split_once(char::is_whitespace) {
        return Some((Some(range_name(name)?), percentage(js_trim(share))?));
    }

    let offset = match lower.as_str() {
        "from" => 0.0,
        "to" => FULL_PERCENT,
        other => percentage(other).filter(|offset| (0.0..=FULL_PERCENT).contains(offset))?,
    };
    Some((None, offset))
}

/// The steps in the block of a `@keyframes` rule, in the order they run, and the selectors that
/// name no step.
pub(crate) fn read_steps(body: &str) -> (Vec<Keyframe>, Vec<String>) {
    let mut frames = Vec::new();
    let mut refused = Vec::new();
    let mut cursor = 0;
    while let Some(open) = find_from(body, '{', cursor) {
        let close = block_end(body, open + 1);
        let declarations = parse_declarations(cut(body, open + 1, close));
        for selector in split_list(cut(body, cursor, open)) {
            match place_of(selector) {
                None => refused.push(selector.to_owned()),
                Some((range, offset)) => frames.push(Keyframe {
                    offset,
                    range: range.map(str::to_owned),
                    declarations: declarations.clone(),
                }),
            }
        }

        cursor = close + 1;
    }

    frames.sort_by(|left, right| left.offset.total_cmp(&right.offset));
    (frames, refused)
}
