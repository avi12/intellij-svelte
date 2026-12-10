//! Java's `.properties` format, as `java.util.Properties.load(InputStream)` reads it: Latin-1
//! bytes, a backslash escapes, and anything else travels as `\uXXXX`. A value written unescaped
//! loses its backslashes (JSON's among them).

use std::fmt::Write;

/// Appends a value, escaped; in a key the separators are escaped too.
fn push_escaped(out: &mut String, text: &str, is_key: bool) {
    // A leading space would be skipped by the reader
    let rest = match text.strip_prefix(' ') {
        Some(rest) => {
            // In a key the space of that escape is a separator as well
            out.push_str(if is_key { "\\\\ " } else { "\\ " });
            rest
        }
        None => text,
    };
    for character in rest.chars() {
        match character {
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            '\u{c}' => out.push_str("\\f"),
            '=' | ':' | ' ' | '#' | '!' if is_key => {
                out.push('\\');
                out.push(character);
            }
            ' '..='~' => out.push(character),
            _ => push_units(out, character),
        }
    }
}

/// Appends a character as the `\uXXXX` of each of its UTF-16 units.
fn push_units(out: &mut String, character: char) {
    let mut units = [0; 2];
    for unit in character.encode_utf16(&mut units) {
        // Writing to a `String` cannot fail
        let _ = write!(out, "\\u{unit:04x}");
    }
}

/// The text of a `.properties` file that `java.util.Properties` reads back to exactly these keys
/// and values, whatever characters they hold: one `key=value` line each, in ASCII.
///
/// ```
/// use toolchain::host_project::render_host_properties;
/// assert_eq!(render_host_properties([("a b", "é")]), "a\\ b=\\u00e9\n");
/// ```
pub fn render_host_properties<'line>(
    lines: impl IntoIterator<Item = (&'line str, &'line str)>,
) -> String {
    let mut out = String::new();
    for (key, value) in lines {
        push_escaped(&mut out, key, true);
        out.push('=');
        push_escaped(&mut out, value, false);
        out.push('\n');
    }
    out
}

#[cfg(test)]
mod tests {
    use crate::host_project::properties::render_host_properties;

    #[test]
    fn plain_keys_and_values_are_written_one_per_line() {
        assert_eq!(
            render_host_properties([("notificationGroup", "com.example.todo"), ("inlays", "x")]),
            "notificationGroup=com.example.todo\ninlays=x\n"
        );
    }

    #[test]
    fn a_backslash_a_line_break_and_a_leading_space_are_escaped() {
        let json = r#"[{"filePatterns":["a\"b.md"],"description":"one\ntwo"}]"#;
        assert_eq!(
            render_host_properties([("diagnostics", json)]),
            concat!(
                r#"diagnostics=[{"filePatterns":["a\\"b.md"],"description":"one\\ntwo"}]"#,
                "\n"
            )
        );
        assert_eq!(
            render_host_properties([("key", " a\tb\\")]),
            "key=\\ a\\tb\\\\\n"
        );
    }

    #[test]
    fn characters_outside_ascii_travel_as_utf16_escapes() {
        assert_eq!(
            render_host_properties([("key", "é ש 😀")]),
            "key=\\u00e9 \\u05e9 \\ud83d\\ude00\n"
        );
    }

    #[test]
    fn separators_in_a_key_are_escaped() {
        assert_eq!(
            render_host_properties([("a=b: c", "v")]),
            "a\\=b\\:\\ c=v\n"
        );
        assert_eq!(render_host_properties([(" k", "")]), "\\\\ k=\n");
    }
}
