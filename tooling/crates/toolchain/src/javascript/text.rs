//! Text helpers with JavaScript's meaning: the `\w` and `\s` classes of a `u` regular expression,
//! the `$` patterns of a `replace` replacement, and the XML escaping both ports share.

/// Whether a byte is in `\w`: an ASCII letter, digit or underscore.
pub(crate) const fn is_word_byte(byte: u8) -> bool {
    byte.is_ascii_alphanumeric() || byte == b'_'
}

/// Whether a character is in JavaScript's `\s`.
pub(crate) const fn is_space(character: char) -> bool {
    matches!(
        character,
        '\t' | '\n' | '\u{b}' | '\u{c}' | '\r' | ' ' | '\u{a0}' | '\u{1680}' | '\u{2000}'
            ..='\u{200a}'
                | '\u{2028}'
                | '\u{2029}'
                | '\u{202f}'
                | '\u{205f}'
                | '\u{3000}'
                | '\u{feff}'
    )
}

/// The length of the run of `\w` bytes at the start of `text`.
pub(crate) fn word_length(text: &str) -> usize {
    text.bytes().take_while(|byte| is_word_byte(*byte)).count()
}

/// Appends `text` with `&`, `<`, `>` and `"` escaped.
pub(crate) fn push_escaped_xml(out: &mut String, text: &str) {
    for character in text.chars() {
        match character {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            other => out.push(other),
        }
    }
}

/// `text` with `&`, `<`, `>` and `"` escaped.
pub(crate) fn escape_xml(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    push_escaped_xml(&mut out, text);
    out
}

/// One match a `replace` replaces: its text, the text around it and its capture groups.
pub(crate) struct Matched<'text> {
    /// The text the pattern matched.
    pub(crate) text: &'text str,
    /// The text ahead of the match.
    pub(crate) before: &'text str,
    /// The text after the match.
    pub(crate) after: &'text str,
    /// The capture groups, `$1` first.
    pub(crate) groups: &'text [&'text str],
}

/// The base of the digits of a `$nn`.
const DECIMAL_BASE: usize = 10;

/// The capture group a `$n` or `$nn` names, and how many digits name it.
fn group_of<'text>(rest: &str, groups: &[&'text str]) -> Option<(&'text str, usize)> {
    let digit = |index: usize| {
        rest.as_bytes()
            .get(index)
            .filter(|byte| byte.is_ascii_digit())
            .map(|byte| usize::from(byte - b'0'))
    };
    let first = digit(0)?;
    let two = digit(1).map(|second| first * DECIMAL_BASE + second);
    if let Some(number) = two.filter(|number| (1..=groups.len()).contains(number)) {
        return groups.get(number - 1).map(|group| (*group, 2));
    }
    let in_range = (1..=groups.len()).contains(&first);
    in_range.then(|| groups.get(first - 1).map(|group| (*group, 1)))?
}

/// Appends `replacement` with its `$` patterns filled from `matched`, as `String.prototype.replace`
/// reads a replacement string.
pub(crate) fn push_substituted(out: &mut String, replacement: &str, matched: &Matched<'_>) {
    let mut rest = replacement;
    while let Some(found) = rest.find('$') {
        let (head, tail) = rest.split_at(found);
        out.push_str(head);
        let after_dollar = tail.get(1..).unwrap_or_default();
        let (filled, used) = match after_dollar.bytes().next() {
            Some(b'$') => ("$", 1),
            Some(b'&') => (matched.text, 1),
            Some(b'`') => (matched.before, 1),
            Some(b'\'') => (matched.after, 1),
            _ => group_of(after_dollar, matched.groups).unwrap_or(("$", 0)),
        };
        out.push_str(filled);
        rest = after_dollar.get(used..).unwrap_or_default();
    }
    out.push_str(rest);
}

#[cfg(test)]
mod tests {
    use crate::javascript::text::{escape_xml, push_substituted, Matched};

    fn substituted(replacement: &str) -> String {
        let mut out = String::new();
        let matched = Matched {
            text: "M",
            before: "B",
            after: "A",
            groups: &["one"],
        };
        push_substituted(&mut out, replacement, &matched);
        out
    }

    #[test]
    fn dollar_patterns_fill_like_replace() {
        assert_eq!(
            substituted("[$$|$&|$`|$'|$1|$2|$0|$<x>|$]"),
            "[$|M|B|A|one|$2|$0|$<x>|$]"
        );
        assert_eq!(substituted("$11"), "one1");
    }

    #[test]
    fn xml_escapes_the_four_characters() {
        assert_eq!(escape_xml(r#"a&<>"'"#), "a&amp;&lt;&gt;&quot;'");
    }
}
