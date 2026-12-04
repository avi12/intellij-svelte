//! One XML element of `plugin.xml`, escaped.

/// Appends text with `&`, `<`, `>` and `"` escaped.
fn write_escaped(out: &mut String, text: &str) {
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

/// An empty element with its attributes, in order, as one line.
pub(crate) fn empty_element(name: &str, attributes: &[(&str, String)]) -> String {
    let mut out = format!("<{name}");
    for (key, value) in attributes {
        out.push(' ');
        out.push_str(key);
        out.push_str("=\"");
        write_escaped(&mut out, value);
        out.push('"');
    }
    out.push_str("/>");
    out
}
