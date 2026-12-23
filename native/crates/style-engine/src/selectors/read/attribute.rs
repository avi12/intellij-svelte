//! Reads `[attribute]` tests.

use crate::javascript::number::js_trim;
use crate::selectors::namespaces::Namespaces;
use crate::selectors::selector::AttributeTest;
use crate::syntax::{identifier, string_text, unescaped, words};

const OPERATORS: [&str; 6] = ["~=", "|=", "^=", "$=", "*=", "="];
const NAMESPACE_SEPARATOR: char = '|';

// The operator, where the name before it ends and where the value after it starts.
fn operator_in(text: &str) -> Option<(&'static str, usize, usize)> {
    let equals = text.find('=')?;
    let operator = OPERATORS.iter().find(|operator| {
        text.get(..=equals)
            .is_some_and(|start| start.ends_with(**operator))
    })?;
    let end = equals + 1;
    Some((operator, end - operator.len(), end))
}

fn name_of(written: &str) -> Option<String> {
    let trimmed = js_trim(written);
    let (name, length) = identifier(trimmed)?;
    let is_whole = length == trimmed.len();
    is_whole.then(|| name.into_owned())
}

// `"a b" i`: the value, and whether its case does not count.
fn value_of(written: &str) -> Option<(String, bool)> {
    let parts = words(written);
    let (value, flag) = match parts.as_slice() {
        [value] => (*value, None),
        [value, flag] => (*value, Some(*flag)),
        [] => ("", None),
        _ => return None,
    };
    let is_any_case = match flag.map(str::to_ascii_lowercase).as_deref() {
        None | Some("s") => false,
        Some("i") => true,
        Some(_) => return None,
    };
    let is_quoted = value.starts_with(['"', '\'']);
    let text = if is_quoted {
        string_text(value)?
    } else {
        unescaped(value)
    };
    Some((text.into_owned(), is_any_case))
}

/// Reads what the brackets of an attribute test hold; `None` when it is no test. The `bool` says
/// whether a component can have the attribute at all.
pub(super) fn attribute_test(
    inside: &str,
    namespaces: &Namespaces,
) -> Option<(AttributeTest, bool)> {
    let operator = operator_in(inside);
    let written = operator.map_or(inside, |(_, end, _)| inside.get(..end).unwrap_or_default());
    let (prefix, name) = written
        .split_once(NAMESPACE_SEPARATOR)
        .map_or((None, written), |(prefix, name)| {
            (Some(js_trim(prefix)), name)
        });
    // An attribute without a prefix is in no namespace, as those of a component are.
    let is_plain = matches!(prefix, None | Some("" | "*"));
    let is_declared =
        is_plain || prefix.is_some_and(|prefix| namespaces.is_of_components(prefix).is_some());
    if !is_declared {
        return None;
    }

    let (expected, is_any_case) = match operator {
        Some((_, _, start)) => value_of(inside.get(start..)?)?,
        None => (String::new(), false),
    };
    let test = AttributeTest {
        name: name_of(name)?,
        operator: operator.map(|(operator, ..)| operator.to_owned()),
        expected,
        is_any_case,
    };
    Some((test, is_plain))
}
