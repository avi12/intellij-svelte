//! `@keyframes`: the steps of an animation.

use crate::javascript::number::js_trim;
use crate::stylesheet::declarations::{cut, find_from, parse_declarations, Declaration};
use crate::stylesheet::parse::block_end;
use crate::syntax::split_list;

const FULL_PERCENT: f64 = 100.0;

/// One step of a `@keyframes` rule.
#[derive(Debug, Clone)]
pub struct Keyframe {
    /// How far through the animation, 0 to 100.
    pub offset: f64,
    /// What the step sets.
    pub declarations: Vec<Declaration>,
}

/// The name a `@keyframes` rule gives; `None` for any other rule.
pub(crate) fn keyframes_name(prelude: &str) -> Option<&str> {
    crate::syntax::after_word(prelude, "@keyframes")
}

// A step's selector (`from`, `to`, `40%`): its offset.
fn keyframe_offset(selector: &str) -> Option<f64> {
    let lower = js_trim(selector).to_lowercase();
    let offset = match lower.as_str() {
        "from" => 0.0,
        "to" => FULL_PERCENT,
        other => {
            let number = js_trim(other.strip_suffix('%')?);
            if number.is_empty() {
                0.0
            } else {
                number.parse::<f64>().ok()?
            }
        }
    };
    (0.0..=FULL_PERCENT).contains(&offset).then_some(offset)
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
            match keyframe_offset(selector) {
                None => refused.push(selector.to_owned()),
                Some(offset) => frames.push(Keyframe {
                    offset,
                    declarations: declarations.clone(),
                }),
            }
        }

        cursor = close + 1;
    }

    frames.sort_by(|left, right| left.offset.total_cmp(&right.offset));
    (frames, refused)
}
