//! The `.properties` resource bundles the IDE reads: one file per locale, values in `MessageFormat`
//! and escaped to ASCII.

use std::fmt::Write as _;

use crate::i18n::catalog::{CatalogEntry, SUBSTITUTION_LIMIT};
use crate::i18n::format::format_message;
use crate::javascript::collate::locale_compare;

/// The substitutions that turn `$1` to `$9` into `{0}` to `{8}`.
const MESSAGE_FORMAT_SLOTS: [&str; SUBSTITUTION_LIMIT] = [
    "{0}", "{1}", "{2}", "{3}", "{4}", "{5}", "{6}", "{7}", "{8}",
];

/// Room for `_`, a locale's separator and `.properties` beside the bundle and locale names.
const SUFFIX_ROOM: usize = 12;
/// The length of a `MessageFormat` slot, `{0}`.
const SLOT_LENGTH: usize = 3;

/// The path of a locale's bundle file: `messages.PluginBundle` in `he` is
/// `messages/PluginBundle_he.properties`, the default locale's has no suffix.
pub fn bundle_file(bundle: &str, locale: &str, is_default: bool) -> String {
    let (folder, name) = bundle
        .rsplit_once('.')
        .map_or(("", bundle), |(folder, name)| (folder, name));
    let mut out = String::with_capacity(bundle.len() + locale.len() + SUFFIX_ROOM);
    let has_folder = !folder.is_empty() || bundle.starts_with('.');
    if has_folder {
        out.push_str(&folder.replace('.', "/"));
        out.push('/');
    }
    out.push_str(name);
    if !is_default {
        out.push('_');
        out.push_str(locale);
    }
    out.push_str(".properties");
    out
}

/// Whether a text holds a `MessageFormat` slot: `{` and a digit and `}`.
fn has_slot(text: &str) -> bool {
    text.as_bytes()
        .windows(SLOT_LENGTH)
        .any(|window| matches!(window, [b'{', digit, b'}'] if digit.is_ascii_digit()))
}

/// A message as a bundle value: its slots as `{0}` to `{8}`, and its apostrophes doubled only when
/// it has a slot, since only then does the IDE read it as `MessageFormat`.
pub fn bundle_value(entry: &CatalogEntry) -> String {
    let text = format_message(entry, &MESSAGE_FORMAT_SLOTS);
    if has_slot(&text) {
        return text.replace('\'', "''");
    }
    text
}

/// Appends a value escaped for a `.properties` file: `\`, line feeds, and everything outside
/// printable ASCII as `\uXXXX` of its code point.
fn push_escaped(out: &mut String, value: &str) {
    for character in value.chars() {
        match character {
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            ' '..='~' => out.push(character),
            other => {
                let _ = write!(out, "\\u{:04x}", u32::from(other));
            }
        }
    }
}

/// A `.properties` file of the lines, sorted by key as `localeCompare` sorts them.
pub fn render_properties<'line>(
    lines: impl IntoIterator<Item = (&'line str, &'line str)>,
) -> String {
    let mut sorted: Vec<(&str, &str)> = lines.into_iter().collect();
    sorted.sort_by(|(left, _), (right, _)| locale_compare(left, right));
    let size = sorted
        .iter()
        .map(|(key, value)| key.len() + value.len() + 2)
        .sum();
    let mut out = String::with_capacity(size);
    for (key, value) in sorted {
        out.push_str(key);
        out.push('=');
        push_escaped(&mut out, value);
        out.push('\n');
    }
    if out.is_empty() {
        out.push('\n');
    }
    out
}

#[cfg(test)]
mod tests {
    use crate::i18n::catalog::CatalogEntry;
    use crate::i18n::properties::{bundle_file, bundle_value, render_properties};

    #[test]
    fn values_become_message_format_and_ascii() {
        assert_eq!(bundle_value(&CatalogEntry::new("It's $1")), "It''s {0}");
        assert_eq!(bundle_value(&CatalogEntry::new("Don't")), "Don't");
        assert_eq!(
            render_properties([("b", "é"), ("a", "x")]),
            "a=x\nb=\\u00e9\n"
        );
        assert_eq!(render_properties([]), "\n");
    }

    #[test]
    fn a_bundle_names_its_folder_and_locale() {
        assert_eq!(
            bundle_file("messages.PluginBundle", "he", false),
            "messages/PluginBundle_he.properties"
        );
        assert_eq!(bundle_file("Bundle", "en", true), "Bundle.properties");
    }
}
