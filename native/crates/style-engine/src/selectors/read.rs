//! Parses selectors the tree can answer: tags, classes, ids, `*`, the state pseudo-classes,
//! `[attribute]` tests, the parts' pseudo-elements, `:is()`, `:where()`, `:not()`, `:has()` and the
//! descendant and child combinators. A selector it cannot answer is an error that names the reason,
//! word for word as `src/css/selectors/selector.ts` says it.

use crate::javascript::number::js_trim;
use crate::selectors::list::{collapse, split_list, strip_globals};
use crate::selectors::parts::PSEUDO_ELEMENTS;
use crate::selectors::selector::{
    AttributeTest, Combinator, ComplexSelector, Compound, Group, SIMPLE_PSEUDOS,
};

type Read<T> = Result<T, String>;

const PSEUDO_ELEMENT_PREFIX: usize = 2;
const ATTRIBUTE_OPERATORS: &[u8] = b"~|^$*";

fn is_name_byte(byte: u8) -> bool {
    byte.is_ascii_alphanumeric() || byte == b'_' || byte == b'-'
}

// `/^-?[_a-z][\w-]*/iu`: the length of the identifier position the start of the text.
fn identifier_length(text: &str) -> Option<usize> {
    let bytes = text.as_bytes();
    let sign = usize::from(bytes.first() == Some(&b'-'));
    let first = bytes.get(sign)?;
    let is_start = first.is_ascii_alphabetic() || *first == b'_';
    if !is_start {
        return None;
    }

    let rest = bytes.get(sign + 1..).unwrap_or(&[]);
    Some(sign + 1 + rest.iter().take_while(|byte| is_name_byte(**byte)).count())
}

fn read_name(text: &str, position: usize) -> Read<&str> {
    let rest = text.get(position..).unwrap_or("");
    identifier_length(rest)
        .and_then(|length| rest.get(..length))
        .ok_or_else(|| format!("cannot read \"{rest}\""))
}

// The index of the `)` that closes the `(` just before `start`.
fn group_end(text: &str, start: usize) -> Read<usize> {
    let mut depth = 1_i32;
    for (i_byte, byte) in text.bytes().enumerate().skip(start) {
        match byte {
            b'(' => depth += 1,
            b')' => depth -= 1,
            _ => continue,
        }

        let is_closed = depth == 0;
        if is_closed {
            return Ok(i_byte);
        }
    }

    Err(format!("\"{text}\" has a \"(\" that is never closed"))
}

fn read_pseudo_element(text: &str, position: usize, compound: &mut Compound) -> Read<usize> {
    let name = read_name(text, position + PSEUDO_ELEMENT_PREFIX)?;
    let lower = name.to_lowercase();
    let Some((_, part)) = PSEUDO_ELEMENTS
        .iter()
        .find(|(written, _)| *written == lower)
    else {
        let supported: Vec<String> = PSEUDO_ELEMENTS
            .iter()
            .map(|(written, _)| format!("::{written}"))
            .collect();
        return Err(format!(
            "::{name} is not supported (supported: {})",
            supported.join(", ")
        ));
    };

    compound.pseudo_element = Some(*part);
    Ok(position + PSEUDO_ELEMENT_PREFIX + name.len())
}

// The value of an attribute test after its operator: `"a"`, `'a'` or a bare word, and its end.
fn attribute_value(bytes: &[u8], start: usize) -> Vec<(usize, usize, usize)> {
    let mut options = Vec::new();
    for quote in *b"\"'" {
        let is_quoted = bytes.get(start) == Some(&quote);
        if !is_quoted {
            continue;
        }

        let rest = bytes.get(start + 1..).unwrap_or(&[]);
        if let Some(close) = rest.iter().position(|byte| *byte == quote) {
            options.push((start + 1, start + 1 + close, start + 2 + close));
        }
    }

    let rest = bytes.get(start..).unwrap_or(&[]);
    let bare = rest
        .iter()
        .take_while(|byte| !byte.is_ascii_whitespace() && **byte != b']')
        .count();
    options.push((start, start + bare, start + bare));
    options
}

fn skip_spaces(bytes: &[u8], position: usize) -> usize {
    position
        + bytes
            .get(position..)
            .unwrap_or(&[])
            .iter()
            .take_while(|byte| byte.is_ascii_whitespace())
            .count()
}

// `/^\[\s*([\w-]+)\s*(?:([~|^$*]?=)\s*(?:"([^"]*)"|'([^']*)'|([^\s\]]*))\s*)?\]/u`, read by hand.
fn attribute_test(text: &str) -> Option<(AttributeTest, usize)> {
    let bytes = text.as_bytes();
    let name_start = skip_spaces(bytes, 1);
    let name_length = bytes
        .get(name_start..)?
        .iter()
        .take_while(|byte| is_name_byte(**byte))
        .count();
    let has_name = name_length > 0;
    if !has_name {
        return None;
    }

    let name = text.get(name_start..name_start + name_length)?.to_owned();
    let after_name = skip_spaces(bytes, name_start + name_length);
    let has_modifier = bytes
        .get(after_name)
        .is_some_and(|byte| ATTRIBUTE_OPERATORS.contains(byte));
    let operator_end = after_name + usize::from(has_modifier);
    let is_assignment = bytes.get(operator_end) == Some(&b'=');
    if is_assignment {
        let operator = text.get(after_name..=operator_end)?.to_owned();
        let value_start = skip_spaces(bytes, operator_end + 1);
        for (from, to, end) in attribute_value(bytes, value_start) {
            let close = skip_spaces(bytes, end);
            let is_closed = bytes.get(close) == Some(&b']');
            if is_closed {
                let attribute = AttributeTest {
                    name,
                    operator: Some(operator),
                    expected: text.get(from..to)?.to_owned(),
                };
                return Some((attribute, close + 1));
            }
        }
    }

    let is_closed = bytes.get(after_name) == Some(&b']');
    is_closed.then(|| {
        let attribute = AttributeTest {
            name,
            operator: None,
            expected: String::new(),
        };
        (attribute, after_name + 1)
    })
}

fn read_attribute(text: &str, position: usize, compound: &mut Compound) -> Read<usize> {
    let rest = text.get(position..).unwrap_or("");
    let Some((attribute, length)) = attribute_test(rest) else {
        return Err(format!(
            "cannot read \"{rest}\" as [attribute], [attribute=value], ^=, $=, *=, ~= or |="
        ));
    };

    compound.attributes.push(attribute);
    Ok(position + length)
}

fn read_pseudo(text: &str, position: usize, compound: &mut Compound) -> Read<usize> {
    let bytes = text.as_bytes();
    let is_element = bytes.get(position + 1) == Some(&b':');
    if is_element {
        return read_pseudo_element(text, position, compound);
    }

    let name = read_name(text, position + 1)?;
    let end = position + 1 + name.len();
    let is_call = bytes.get(end) == Some(&b'(');
    let is_has = name == "has" && is_call;
    if is_has {
        let close = group_end(text, end + 1)?;
        let relative = read_relative_list(text.get(end + 1..close).unwrap_or(""))?;
        let (relations, selectors) = relative.into_iter().unzip();
        compound.groups.push(Group {
            is_negated: false,
            is_weightless: false,
            selectors,
            relations: Some(relations),
        });
        return Ok(close + 1);
    }

    let is_group = matches!(name, "not" | "is" | "where") && is_call;
    if is_group {
        let close = group_end(text, end + 1)?;
        compound.groups.push(Group {
            is_negated: name == "not",
            is_weightless: name == "where",
            selectors: read_selector_list(text.get(end + 1..close).unwrap_or(""))?,
            relations: None,
        });
        return Ok(close + 1);
    }

    let Some((_, pseudo)) = SIMPLE_PSEUDOS.iter().find(|(written, _)| *written == name) else {
        let supported: Vec<String> = SIMPLE_PSEUDOS
            .iter()
            .map(|(written, _)| format!(":{written}"))
            .collect();
        return Err(format!(
            ":{name} is not supported (supported: {}, :not(), :is(), :where(), :has())",
            supported.join(", ")
        ));
    };

    compound.pseudos.push(*pseudo);
    Ok(end)
}

fn read_compound_part(text: &str, position: usize, compound: &mut Compound) -> Read<usize> {
    match text.as_bytes().get(position) {
        Some(b'[') => read_attribute(text, position, compound),
        Some(b':') => read_pseudo(text, position, compound),
        Some(b'*') => {
            compound.tag = None;
            Ok(position + 1)
        }
        Some(b'.') => {
            let name = read_name(text, position + 1)?;
            compound.classes.push(name.to_owned());
            Ok(position + 1 + name.len())
        }
        Some(b'#') => {
            let name = read_name(text, position + 1)?;
            compound.id = Some(name.to_owned());
            Ok(position + 1 + name.len())
        }
        _ => {
            let tag = read_name(text, position)?;
            compound.tag = Some(tag.to_lowercase());
            Ok(position + tag.len())
        }
    }
}

// `:has(> .a, .b .c)`: each selector of the list, with how it hangs from the element.
fn read_relative_list(text: &str) -> Read<Vec<(Combinator, ComplexSelector)>> {
    split_list(text)
        .into_iter()
        .map(|item| {
            let trimmed = js_trim(item);
            if trimmed.starts_with(['+', '~']) {
                return Err(format!(
                    ":has({item}) is not supported: write a descendant or child selector (\".a\", \"> .a\")"
                ));
            }

            match trimmed.strip_prefix('>') {
                Some(rest) => Ok((Combinator::Child, read_selector(rest)?)),
                None => Ok((Combinator::Descendant, read_selector(item)?)),
            }
        })
        .collect()
}

fn read_selector(text: &str) -> Read<ComplexSelector> {
    let source = collapse(&strip_globals(text));
    if source.is_empty() {
        return Err("an empty selector".to_owned());
    }

    let mut compounds = Vec::new();
    let mut combinators = Vec::new();
    let mut compound = Compound::default();
    let mut is_pending = true;
    let mut cursor = 0;
    while let Some(byte) = source.as_bytes().get(cursor) {
        let combinator = match byte {
            b' ' => Some(Combinator::Descendant),
            b'>' => Some(Combinator::Child),
            _ => None,
        };
        if let Some(combinator) = combinator {
            compounds.push(std::mem::take(&mut compound));
            combinators.push(combinator);
            is_pending = true;
            cursor += 1;
            continue;
        }

        cursor = read_compound_part(&source, cursor, &mut compound)?;
        is_pending = false;
    }

    if is_pending {
        return Err(format!("\"{text}\" ends with a combinator"));
    }

    compounds.push(compound);
    Ok(ComplexSelector::new(compounds, combinators))
}

fn read_selector_list(text: &str) -> Read<Vec<ComplexSelector>> {
    split_list(text).into_iter().map(read_selector).collect()
}

/// Parses one selector without commas: `.row > button:not(.primary)`; the error says why it is not
/// supported.
pub fn parse_selector(text: &str) -> Result<ComplexSelector, String> {
    read_selector(text)
}

/// Parses a comma-separated list of selectors; one that is not supported fails the list.
pub fn parse_selector_list(text: &str) -> Result<Vec<ComplexSelector>, String> {
    read_selector_list(text)
}
