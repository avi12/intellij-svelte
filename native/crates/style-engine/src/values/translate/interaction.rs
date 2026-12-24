//! What the user works with: the pointer, the caret, scroll bars and scrolling, native marks.

pub(crate) mod controls;
pub(crate) mod cursor;
pub(crate) mod scroll;

use crate::javascript::number::js_trim;

fn unknown(value: &str, supported: &[&str]) -> String {
    format!(
        "\"{value}\" is not supported (supported: {})",
        supported.join(", ")
    )
}

/// The word of a list that a value is, in lower case, or why it is none of them.
fn word_of(supported: &[&str], value: &str) -> Result<String, String> {
    let lower = js_trim(value).to_lowercase();
    if supported.contains(&lower.as_str()) {
        return Ok(lower);
    }

    Err(unknown(value, supported))
}
