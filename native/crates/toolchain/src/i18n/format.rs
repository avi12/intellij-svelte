//! `formatMessage`: a message's `$1` to `$9`, `$name$` placeholders and `$$` filled in, as
//! `chrome.i18n.getMessage` fills them.

use crate::i18n::catalog::{CatalogEntry, SUBSTITUTION_LIMIT};
use crate::javascript::text::word_length;

/// What follows a `$` in a message.
enum Token<'text> {
    /// `$$`: a dollar sign.
    Dollar,
    /// `$1` to `$9`.
    Slot(u8),
    /// `$name$`.
    Placeholder(&'text str),
}

/// The token after a `$`, and how many bytes after the `$` it takes; `None` when the `$` is text.
fn token_after(rest: &str) -> Option<(Token<'_>, usize)> {
    let first = rest.bytes().next()?;
    let is_dollar = first == b'$';
    if is_dollar {
        return Some((Token::Dollar, 1));
    }
    if (b'1'..=b'9').contains(&first) {
        return Some((Token::Slot(first - b'0'), 1));
    }
    let length = word_length(rest);
    let (name, tail) = rest.split_at_checked(length)?;
    let is_closed = length > 0 && tail.starts_with('$');
    is_closed.then_some((Token::Placeholder(name), length + 1))
}

/// The substitution a slot names, or nothing.
fn slot_of<'text>(index: u8, substitutions: &[&'text str]) -> &'text str {
    usize::from(index)
        .checked_sub(1)
        .and_then(|position| substitutions.get(position))
        .copied()
        .unwrap_or_default()
}

/// Appends a placeholder's content with its `$1` to `$9` filled.
fn push_slots_filled(out: &mut String, content: &str, substitutions: &[&str]) {
    let mut rest = content;
    while let Some(found) = rest.find('$') {
        let (head, tail) = rest.split_at(found);
        out.push_str(head);
        let digit = tail
            .as_bytes()
            .get(1)
            .filter(|byte| (b'1'..=b'9').contains(*byte));
        let Some(digit) = digit else {
            out.push('$');
            rest = tail.get(1..).unwrap_or_default();
            continue;
        };
        out.push_str(slot_of(digit - b'0', substitutions));
        rest = tail.get(2..).unwrap_or_default();
    }
    out.push_str(rest);
}

/// A message with its substitutions filled in; more than nine substitutions give an empty string.
pub fn format_message(entry: &CatalogEntry, substitutions: &[&str]) -> String {
    let is_over_limit = substitutions.len() > SUBSTITUTION_LIMIT;
    if is_over_limit {
        return String::new();
    }
    let placeholders: Vec<(String, &str)> = entry
        .placeholders
        .iter()
        .flat_map(|placeholders| placeholders.iter())
        .map(|(name, placeholder)| (name.to_lowercase(), placeholder.content.as_str()))
        .collect();
    let content_of = |name: &str| {
        let wanted = name.to_lowercase();
        placeholders
            .iter()
            .rev()
            .find(|(key, _content)| *key == wanted)
            .map_or("", |(_key, content)| *content)
    };
    let message = entry.message.as_str();
    let mut out = String::with_capacity(message.len());
    let mut rest = message;
    while let Some(found) = rest.find('$') {
        let (head, tail) = rest.split_at(found);
        out.push_str(head);
        let after_dollar = tail.get(1..).unwrap_or_default();
        let Some((token, used)) = token_after(after_dollar) else {
            out.push('$');
            rest = after_dollar;
            continue;
        };
        match token {
            Token::Dollar => out.push('$'),
            Token::Slot(index) => out.push_str(slot_of(index, substitutions)),
            Token::Placeholder(name) => {
                push_slots_filled(&mut out, content_of(name), substitutions);
            }
        }
        rest = after_dollar.get(used..).unwrap_or_default();
    }
    out.push_str(rest);
    out
}

#[cfg(test)]
mod tests {
    use crate::i18n::catalog::CatalogEntry;
    use crate::i18n::format::format_message;

    #[test]
    fn slots_dollars_and_bare_names() {
        let entry = CatalogEntry::new("Cost: $$1, $0, $name, $2");
        assert_eq!(
            format_message(&entry, &["a", "b"]),
            "Cost: $1, $0, $name, b"
        );
        assert_eq!(format_message(&entry, &["x"; 10]), "");
    }
}
