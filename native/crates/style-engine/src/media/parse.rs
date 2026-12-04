//! Reads `@media` and `@container` preludes into query trees.

use crate::js::number::js_trim;
use crate::media::feature::{supported_features, Feature, Kind};
use crate::media::{Comparison, ContainerQuery, MediaQuery, Operand, Test};
use crate::selectors::split_list;
use crate::values::split_value;

const MEDIA_TYPES: [(&str, bool); 4] = [
    ("screen", true),
    ("all", true),
    ("print", false),
    ("speech", false),
];
const TWO_PART_RANGE: usize = 3;
const THREE_PART_RANGE: usize = 5;
const LOGICAL: [(&str, &str); 2] = [("inline-size", "width"), ("block-size", "height")];
const RESERVED: [&str; 4] = ["not", "and", "or", "only"];
const OPERATORS: [(&str, Comparison); 5] = [
    ("<=", Comparison::AtMost),
    (">=", Comparison::AtLeast),
    ("<", Comparison::Below),
    (">", Comparison::Above),
    ("=", Comparison::Equal),
];
const OPERATOR_STARTS: [char; 3] = ['<', '>', '='];

fn unknown_feature(name: &str) -> String {
    let supported = supported_features();
    format!("the media feature \"{name}\" is not supported (supported: {supported})")
}

fn is_feature_name(text: &str) -> bool {
    !text.is_empty()
        && text
            .chars()
            .all(|found| found.is_ascii_alphabetic() || found == '-')
}

fn colon_test(text: &str) -> Result<Test, String> {
    let (head, value) = match text.split_once(':') {
        Some((head, value)) => (head.trim_end(), Some(value.trim_start())),
        None => (text, None),
    };
    let is_empty_value = value.is_some_and(str::is_empty);
    let is_malformed = is_empty_value || !is_feature_name(head);
    if is_malformed {
        return Err(format!("\"({text})\" is not a media feature"));
    }

    let lower = head.to_ascii_lowercase();
    let prefix = ["min-", "max-"]
        .into_iter()
        .find(|prefix| lower.len() > prefix.len() && lower.starts_with(prefix));
    let length = prefix.map_or(0, str::len);
    let name = head.get(length..).unwrap_or_default();
    let written_prefix = head.get(..length).unwrap_or_default();
    let feature = Feature::named(name).ok_or_else(|| unknown_feature(name))?;
    let is_bad_range = prefix.is_some() && !feature.is_range();
    if is_bad_range {
        return Err(format!(
            "\"{written_prefix}{name}\" is not a range: write \"({name}: value)\""
        ));
    }

    let Some(value) = value else {
        return Ok(Test::Boolean(feature));
    };

    let is_keyword = feature.kind == Kind::Keyword;
    if is_keyword {
        return Ok(Test::Keyword(feature, js_trim(value).to_lowercase()));
    }

    let wanted = feature.kind.number_of(value).ok_or_else(|| {
        let kind = feature.kind.name();
        let example = feature.kind.example();
        format!("{written_prefix}{name} takes a {kind} such as {example}, not \"{value}\"")
    })?;
    // The prefix's operator is looked up as written: `MIN-width` compares for equality.
    let operator = match written_prefix {
        "min-" => Comparison::AtLeast,
        "max-" => Comparison::AtMost,
        _ => Comparison::Equal,
    };
    Ok(Test::Compare(feature, operator, wanted))
}

// The operands of a range, and the operators between them.
fn split_range(text: &str) -> (Vec<&str>, Vec<Comparison>) {
    let mut operands = Vec::new();
    let mut found = Vec::new();
    let mut rest = text;
    while let Some(start) = rest.find(OPERATOR_STARTS) {
        let tail = rest.get(start..).unwrap_or_default();
        let Some((written, operator)) = OPERATORS
            .iter()
            .find(|(written, _)| tail.starts_with(written))
        else {
            break;
        };

        operands.push(js_trim(rest.get(..start).unwrap_or_default()));
        found.push(*operator);
        rest = tail.get(written.len()..).unwrap_or_default();
    }

    operands.push(js_trim(rest));
    (operands, found)
}

fn range_test(text: &str) -> Result<Test, String> {
    let (operands, operators) = split_range(text);
    let features: Vec<Feature> = operands
        .iter()
        .filter_map(|operand| Feature::named(operand))
        .collect();
    let parts = operands.len() + operators.len();
    let is_sized = parts == TWO_PART_RANGE || parts == THREE_PART_RANGE;
    let only = match features.as_slice() {
        [feature] if is_sized => Some(*feature),
        _ => None,
    };
    let Some(feature) = only else {
        let unknown = operands
            .iter()
            .find(|operand| is_feature_name(operand) && Feature::named(operand).is_none());
        return Err(unknown.map_or_else(
            || format!("\"({text})\" compares one media feature with values"),
            |name| unknown_feature(name),
        ));
    };

    if !feature.is_range() {
        return Err(format!(
            "\"({text})\" compares a feature that is not a range"
        ));
    }

    let values = operands
        .iter()
        .map(|operand| {
            if Feature::named(operand).is_some() {
                return Ok(Operand::Reading);
            }

            feature
                .kind
                .number_of(operand)
                .map(Operand::Value)
                .ok_or_else(|| {
                    let kind = feature.kind.name();
                    let example = feature.kind.example();
                    format!("\"({text})\" compares a {kind} such as {example}")
                })
        })
        .collect::<Result<Vec<_>, _>>()?;
    Ok(Test::Range(feature, values, operators))
}

fn feature_test(text: &str) -> Result<Test, String> {
    if text.contains(OPERATOR_STARTS) {
        return range_test(text);
    }

    colon_test(text)
}

fn is_condition(inner: &str) -> bool {
    let tokens = split_value(inner);
    let is_group = inner.starts_with('(');
    let is_negated = tokens
        .first()
        .is_some_and(|token| token.eq_ignore_ascii_case("not"));
    let has_connector = tokens
        .iter()
        .any(|token| token.eq_ignore_ascii_case("and") || token.eq_ignore_ascii_case("or"));
    is_group || is_negated || has_connector
}

fn operand_test(token: &str) -> Result<Test, String> {
    let lower = token.to_lowercase();
    if let Some((_, is_matching)) = MEDIA_TYPES.iter().find(|(name, _)| *name == lower) {
        return Ok(Test::Type(*is_matching));
    }

    let Some(group) = token
        .strip_prefix('(')
        .and_then(|rest| rest.strip_suffix(')'))
    else {
        let supported = MEDIA_TYPES.map(|(name, _)| name).join(", ");
        return Err(format!(
            "the media type \"{token}\" is not supported (supported: {supported})"
        ));
    };

    let inner = js_trim(group);
    if is_condition(inner) {
        return condition_test(&split_value(inner));
    }

    feature_test(inner)
}

fn condition_test(tokens: &[String]) -> Result<Test, String> {
    let first = tokens
        .first()
        .map(|token| token.to_lowercase())
        .unwrap_or_default();
    let is_negated = first == "not";
    let is_prefixed = is_negated || first == "only";
    let words = tokens.get(usize::from(is_prefixed)..).unwrap_or_default();
    let mut operands = Vec::new();
    let mut connectors: Vec<String> = Vec::new();
    for (i_word, word) in words.iter().enumerate() {
        let is_connector = i_word % 2 == 1;
        if is_connector {
            let connector = word.to_lowercase();
            if !connectors.contains(&connector) {
                connectors.push(connector);
            }

            continue;
        }

        operands.push(operand_test(word)?);
    }

    let written = tokens.join(" ");
    let has_foreign = connectors.iter().any(|word| word != "and" && word != "or");
    let is_even = words.len() % 2 == 0;
    let is_broken = operands.is_empty() || is_even || has_foreign;
    if is_broken {
        return Err(format!("\"{written}\" is not a media query"));
    }

    let is_mixed = connectors.len() > 1;
    if is_mixed {
        return Err(format!(
            "\"{written}\" mixes \"and\" and \"or\": put one of them in parentheses"
        ));
    }

    let is_or = connectors.iter().any(|word| word == "or");
    Ok(Test::Group {
        operands,
        is_or,
        is_negated,
    })
}

/// Reads an `@media` prelude: a comma list of queries, any of which may match.
pub fn parse_media_query(text: &str) -> Result<MediaQuery, String> {
    let queries = split_list(text)
        .into_iter()
        .map(|part| condition_test(&split_value(part)))
        .collect::<Result<Vec<_>, _>>()?;
    Ok(MediaQuery { queries })
}

// A container's name before its condition.
fn named_container(text: &str) -> Option<(&str, &str)> {
    let (name, condition) = text.split_once(char::is_whitespace)?;
    let is_start_valid =
        name.starts_with(|found: char| found.is_ascii_alphabetic() || "_-".contains(found));
    let is_word = name
        .chars()
        .all(|found| found.is_ascii_alphanumeric() || "_-".contains(found));
    let leading = name.split('-').next().unwrap_or_default().to_lowercase();
    let is_reserved = RESERVED.contains(&leading.as_str());
    let is_name = is_start_valid && is_word && !is_reserved;
    is_name.then(|| (name, condition.trim_start()))
}

// `inline-size` and `block-size` are the width and height in the horizontal writing mode.
fn physical(condition: &str) -> String {
    let mut written = condition.to_owned();
    for (logical, side) in LOGICAL {
        let mut from = 0;
        while let Some(found) = written
            .to_ascii_lowercase()
            .get(from..)
            .and_then(|rest| rest.find(logical))
        {
            let start = from + found;
            written.replace_range(start..start + logical.len(), side);
            from = start + side.len();
        }
    }

    written
}

/// Reads an `@container` prelude: an optional name and a size condition.
pub fn parse_container_query(text: &str) -> Result<ContainerQuery, String> {
    let trimmed = js_trim(text);
    if trimmed.to_ascii_lowercase().contains("style(") {
        return Err(
            "a style() container query is not supported (a container query asks the size of a container)".to_owned(),
        );
    }

    let named = named_container(trimmed);
    let condition = physical(named.map_or(trimmed, |(_, condition)| condition));
    Ok(ContainerQuery {
        name: named.map(|(name, _)| name.to_owned()),
        test: parse_media_query(&condition)?,
    })
}
