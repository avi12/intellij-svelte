//! The regular expressions of `localizePluginXml`, as scanners that match exactly what they match:
//! the localizable tags, their attributes, and `__MSG_name__` references.

use crate::javascript::text::{is_space, is_word_byte};

/// The tags whose attributes may name messages, in the order the expression tries them.
const TAGS: [&str; 5] = [
    "action",
    "group",
    "toolWindow",
    "applicationConfigurable",
    "projectConfigurable",
];

/// What a `<tag ...>` match holds.
pub(super) struct Tag<'text> {
    /// Where the match starts and ends in the text.
    pub(super) range: std::ops::Range<usize>,
    /// The tag's name.
    pub(super) name: &'static str,
    /// Everything between the name and `>`.
    pub(super) attributes: &'text str,
}

/// Whether `text` starts a new word: it is empty or its first byte is not in `\w`.
fn is_word_end(text: &str) -> bool {
    !text.bytes().next().is_some_and(is_word_byte)
}

/// `<(name)\b([^>]*)>` at the start of `text`, for one of `names`: the name and the attributes.
pub(super) fn open_tag_at<'text>(
    text: &'text str,
    names: &[&'static str],
) -> Option<(&'static str, &'text str)> {
    let rest = text.strip_prefix('<')?;
    let name = names
        .iter()
        .find(|name| rest.strip_prefix(**name).is_some_and(is_word_end))?;
    let after_name = rest.get(name.len()..)?;
    let close = after_name.find('>')?;
    Some((name, after_name.get(..close)?))
}

/// Every match of `/<(action|group|toolWindow|applicationConfigurable|projectConfigurable)\b([^>]*)>/g`.
pub(super) fn tags(text: &str) -> impl Iterator<Item = Tag<'_>> {
    let mut from = 0;
    std::iter::from_fn(move || {
        while let Some(offset) = text.get(from..)?.find('<') {
            let start = from + offset;
            let rest = text.get(start..)?;
            if let Some((name, attributes)) = open_tag_at(rest, &TAGS) {
                let end = start + 1 + name.len() + attributes.len() + 1;
                from = end;
                return Some(Tag {
                    range: start..end,
                    name,
                    attributes,
                });
            }
            from = start + 1;
        }
        None
    })
}

/// What an attribute match holds: the whole `␠name="value"`, the name and the value.
pub(super) struct Attribute<'text> {
    /// The text the expression matched, the leading whitespace included.
    pub(super) text: &'text str,
    /// The attribute's name.
    pub(super) name: &'text str,
    /// Its value as written.
    pub(super) value: &'text str,
}

/// `\s([\w:-]+)="([^"]*)"` at the start of `text`.
fn attribute_at(text: &str) -> Option<Attribute<'_>> {
    let space = text
        .chars()
        .next()
        .filter(|character| is_space(*character))?;
    let rest = text.get(space.len_utf8()..)?;
    let name_length = rest
        .bytes()
        .take_while(|byte| is_word_byte(*byte) || matches!(byte, b':' | b'-'))
        .count();
    let (name, after_name) = rest.split_at_checked(name_length)?;
    let quoted = after_name
        .strip_prefix("=\"")
        .filter(|_| !name.is_empty())?;
    let value = quoted.get(..quoted.find('"')?)?;
    let length = space.len_utf8() + name.len() + 2 + value.len() + 1;
    Some(Attribute {
        text: text.get(..length)?,
        name,
        value,
    })
}

/// Every match of `/\s([\w:-]+)="([^"]*)"/g`.
pub(super) fn attributes(text: &str) -> Vec<Attribute<'_>> {
    let mut found = Vec::new();
    let mut from = 0;
    while let Some(rest) = text.get(from..) {
        let Some(character) = rest.chars().next() else {
            break;
        };
        match attribute_at(rest) {
            Some(attribute) => {
                from += attribute.text.len();
                found.push(attribute);
            }
            None => from += character.len_utf8(),
        }
    }
    found
}

/// Whether a byte is in `[\w@]`.
fn is_name_byte(byte: u8) -> bool {
    is_word_byte(byte) || byte == b'@'
}

/// The name of `/^__MSG_([\w@]+)__$/`: a value that is one whole reference.
pub(super) fn whole_reference(value: &str) -> Option<&str> {
    let name = value.strip_prefix("__MSG_")?.strip_suffix("__")?;
    let is_name = !name.is_empty() && name.bytes().all(is_name_byte);
    is_name.then_some(name)
}

/// `__MSG_([\w@]+)__` at the start of `text`: the name and the length of the match. The name runs
/// to the last `__` of the `[\w@]` run, as the greedy expression backtracks to it.
fn reference_at(text: &str) -> Option<(&str, usize)> {
    let rest = text.strip_prefix("__MSG_")?;
    let run_length = rest.bytes().take_while(|byte| is_name_byte(*byte)).count();
    let run = rest.get(..run_length)?;
    let name_length = run.rfind("__").filter(|found| *found > 0)?;
    Some((run.get(..name_length)?, "__MSG_".len() + name_length + 2))
}

/// Replaces every `__MSG_name__` of `text` by what `resolve` makes of the name, appending to `out`.
pub(super) fn replace_references<E>(
    out: &mut String,
    text: &str,
    mut resolve: impl FnMut(&str) -> Result<String, E>,
) -> Result<(), E> {
    let mut rest = text;
    let mut searched = 0;
    while let Some(offset) = rest.get(searched..).and_then(|tail| tail.find("__MSG_")) {
        let found = searched + offset;
        let Some((name, length)) = rest.get(found..).and_then(reference_at) else {
            searched = found + 1;
            continue;
        };
        out.push_str(rest.get(..found).unwrap_or_default());
        out.push_str(&resolve(name)?);
        rest = rest.get(found + length..).unwrap_or_default();
        searched = 0;
    }
    out.push_str(rest);
    Ok(())
}

#[cfg(test)]
mod tests {
    use crate::i18n::scan::{attributes, replace_references, tags, whole_reference};

    #[test]
    fn tags_need_a_word_boundary_and_a_closing_bracket() {
        let found: Vec<_> = tags(r#"<actionX a="1"><action id="x"/><group"#)
            .map(|tag| (tag.name, tag.attributes))
            .collect();
        assert_eq!(found, [("action", r#" id="x"/"#)]);
    }

    #[test]
    fn attributes_and_references_match_like_the_expressions() {
        let found: Vec<_> = attributes(" a=\"1\"\tb:c=\"2\" =\"3\" d=4")
            .iter()
            .map(|attribute| (attribute.name, attribute.value))
            .collect();
        assert_eq!(found, [("a", "1"), ("b:c", "2")]);
        assert_eq!(whole_reference("__MSG_a__b__"), Some("a__b"));
        let mut out = String::new();
        replace_references::<()>(&mut out, "__MSG___MSG_a__b____ x", |name| {
            Ok(format!("[{name}]"))
        })
        .unwrap();
        assert_eq!(out, "[__MSG_a__b__] x");
    }
}
