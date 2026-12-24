//! Reads `@media` and `@container` preludes into query trees.

use crate::javascript::number::js_trim;
use crate::media::feature::{supported_features, Feature, Kind};
use crate::media::scroll::ScrollTest;
use crate::media::style::StyleTest;
use crate::media::{Amount, Comparison, ContainerQuery, CustomMedia, MediaQuery, Operand, Test};
use crate::stylesheet::supports;
use crate::syntax::{call_argument, identifier, parenthesized, split_top, words};

const MEDIA_TYPES: [(&str, bool); 4] = [
    ("screen", true),
    ("all", true),
    ("print", false),
    ("speech", false),
];
const CUSTOM_PREFIX: &str = "--";
const TWO_PART_RANGE: usize = 3;
const THREE_PART_RANGE: usize = 5;
/// What a container is asked about its size, and the media feature that answers it: the writing
/// mode of an IDE is horizontal.
const CONTAINER_FEATURES: [(&str, &str); 6] = [
    ("width", "width"),
    ("height", "height"),
    ("inline-size", "width"),
    ("block-size", "height"),
    ("aspect-ratio", "aspect-ratio"),
    ("orientation", "orientation"),
];
const RESERVED: [&str; 4] = ["not", "and", "or", "none"];
const OPERATORS: [(&str, Comparison); 5] = [
    ("<=", Comparison::AtMost),
    (">=", Comparison::AtLeast),
    ("<", Comparison::Below),
    (">", Comparison::Above),
    ("=", Comparison::Equal),
];
const OPERATOR_STARTS: [char; 3] = ['<', '>', '='];
/// A range before a feature: `min-width`, `-webkit-max-device-pixel-ratio`.
const PREFIXES: [(&str, &str, Comparison); 4] = [
    ("min-", "", Comparison::AtLeast),
    ("max-", "", Comparison::AtMost),
    ("-webkit-min-", "-webkit-", Comparison::AtLeast),
    ("-webkit-max-", "-webkit-", Comparison::AtMost),
];

/// Which rule a condition is of: what a word of it may name depends on it.
#[derive(Clone, Copy)]
enum Query<'a> {
    Media(&'a CustomMedia),
    Container,
    /// What the parentheses of `style()` hold.
    Style,
    /// What the parentheses of `scroll-state()` hold.
    Scroll,
    /// A condition of an `if()`.
    Branch,
}

impl Query<'_> {
    fn feature(self, name: &str) -> Option<Feature> {
        match self {
            Self::Media(_) => Feature::named(name),
            Self::Container => CONTAINER_FEATURES
                .iter()
                .find(|(written, _)| name.eq_ignore_ascii_case(written))
                .and_then(|(_, answer)| Feature::named(answer)),
            Self::Style | Self::Scroll | Self::Branch => None,
        }
    }

    fn unknown_feature(self, name: &str) -> String {
        let is_media = matches!(self, Self::Media(_));
        if is_media {
            let supported = supported_features();
            return format!(
                "the media feature \"{name}\" is not supported (supported: {supported})"
            );
        }

        let supported = CONTAINER_FEATURES.map(|(written, _)| written).join(", ");
        format!("a container query cannot ask \"{name}\" (it asks {supported}, style() and scroll-state())")
    }
}

fn is_feature_name(text: &str) -> bool {
    !text.is_empty()
        && text
            .chars()
            .all(|found| found.is_ascii_alphanumeric() || found == '-')
}

fn amount_of(kind: Kind, text: &str) -> Option<Amount> {
    kind.number_of(text).map(|fixed| Amount {
        text: text.to_owned(),
        fixed,
    })
}

fn keyword_test(feature: Feature, value: &str) -> Result<Test, String> {
    let word = js_trim(value).to_lowercase();
    if feature.words.contains(&word.as_str()) {
        return Ok(Test::Keyword(feature, word));
    }

    Err(format!(
        "{} takes {}, not \"{value}\"",
        feature.name,
        feature.words.join(", ")
    ))
}

fn colon_test(text: &str, query: Query<'_>) -> Result<Test, String> {
    let (head, value) = match text.split_once(':') {
        Some((head, value)) => (js_trim(head), Some(js_trim(value))),
        None => (text, None),
    };
    let is_empty_value = value.is_some_and(str::is_empty);
    let is_malformed = is_empty_value || !is_feature_name(head);
    if is_malformed {
        return Err(format!("\"({text})\" is not a media feature"));
    }

    let lower = head.to_ascii_lowercase();
    let whole = query.feature(&lower);
    let ranged = PREFIXES.iter().find_map(|(written, kept, comparison)| {
        let rest = lower.strip_prefix(written)?;
        Some((format!("{kept}{rest}"), *comparison))
    });
    let (name, comparison) = match (whole.is_some(), ranged) {
        (false, Some((name, comparison))) => (name, Some(comparison)),
        _ => (lower, None),
    };
    let feature = query
        .feature(&name)
        .ok_or_else(|| query.unknown_feature(&name))?;
    let is_bad_range = comparison.is_some() && !feature.is_range();
    if is_bad_range {
        return Err(format!(
            "\"{head}\" is not a range: write \"({name}: value)\""
        ));
    }

    let Some(value) = value else {
        // `(min-width)` asks nothing.
        let is_bare_range = comparison.is_some();
        return if is_bare_range {
            Err(format!("\"({head})\" needs a value"))
        } else {
            Ok(Test::Boolean(feature))
        };
    };

    let is_keyword = feature.kind == Kind::Keyword;
    if is_keyword {
        return keyword_test(feature, value);
    }

    let wanted = amount_of(feature.kind, value).ok_or_else(|| {
        let kind = feature.kind.name();
        let example = feature.kind.example();
        format!("{head} takes a {kind} such as {example}, not \"{value}\"")
    })?;
    Ok(Test::Compare(
        feature,
        comparison.unwrap_or(Comparison::Equal),
        wanted,
    ))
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

fn range_test(text: &str, query: Query<'_>) -> Result<Test, String> {
    let (operands, operators) = split_range(text);
    let features: Vec<Feature> = operands
        .iter()
        .filter_map(|operand| query.feature(operand))
        .collect();
    let parts = operands.len() + operators.len();
    let is_sized = parts == TWO_PART_RANGE || parts == THREE_PART_RANGE;
    let only = match features.as_slice() {
        [feature] if is_sized => Some(*feature),
        _ => None,
    };
    let Some(feature) = only else {
        let is_name = |operand: &&&str| {
            is_feature_name(operand)
                && !operand.starts_with(|first: char| first.is_ascii_digit())
                && query.feature(operand).is_none()
        };
        return Err(operands.iter().find(is_name).map_or_else(
            || format!("\"({text})\" compares one media feature with values"),
            |name| query.unknown_feature(name),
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
            let is_feature = query.feature(operand).is_some();
            if is_feature {
                return Ok(Operand::Reading);
            }

            amount_of(feature.kind, operand)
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

// `--card: warm`, `--gap > 4px`, `--card` or `color: red`, inside `style()`.
fn style_test(text: &str) -> Result<Test, String> {
    let unreadable = || {
        format!(
            "\"style({text})\" is not supported: write a property and a value, a custom property alone, or a comparison such as --gap > 4px"
        )
    };
    let declared = identifier(text).and_then(|(name, length)| {
        let rest = js_trim(text.get(length..)?);
        rest.strip_prefix(':')
            .map(|value| (name.into_owned(), js_trim(value).to_owned()))
    });
    if let Some((property, value)) = declared {
        return StyleTest::equal(&property, &value)
            .map(Test::Style)
            .ok_or_else(unreadable);
    }

    if text.contains(OPERATOR_STARTS) {
        let (operands, comparisons) = split_range(text);
        let is_whole = operands.iter().all(|operand| !operand.is_empty());
        let is_range = is_whole && (1..=2).contains(&comparisons.len());
        return is_range
            .then(|| Test::Style(StyleTest::Range(owned(operands), comparisons)))
            .ok_or_else(unreadable);
    }

    let is_custom = text.starts_with(CUSTOM_PREFIX) && identifier(text).is_some();
    is_custom
        .then(|| Test::Style(StyleTest::Set(text.to_owned())))
        .ok_or_else(unreadable)
}

fn owned(parts: Vec<&str>) -> Vec<String> {
    parts.into_iter().map(str::to_owned).collect()
}

fn feature_test(text: &str, query: Query<'_>) -> Result<Test, String> {
    if let Query::Media(custom) = query {
        let is_custom = text.starts_with(CUSTOM_PREFIX);
        if is_custom {
            return custom
                .get(text)
                .map(|found| Test::Group {
                    operands: found.queries.clone(),
                    is_or: true,
                    is_negated: false,
                })
                .ok_or_else(|| {
                    format!("no @custom-media above it in this stylesheet names \"{text}\"")
                });
        }
    }

    match query {
        Query::Style => return style_test(text),
        Query::Scroll => return scroll_test(text),
        _ => {}
    }

    if text.contains(OPERATOR_STARTS) {
        return range_test(text, query);
    }

    colon_test(text, query)
}

fn is_condition(inner: &str) -> bool {
    let tokens = words(inner);
    let is_group = inner.starts_with('(');
    let is_word = |token: &&str, wanted: &str| token.eq_ignore_ascii_case(wanted);
    let is_negated = tokens.first().is_some_and(|token| is_word(token, "not"));
    let has_call = tokens
        .first()
        .is_some_and(|token| token.contains('(') && !token.contains(':'));
    let has_connector = tokens
        .iter()
        .any(|token| is_word(token, "and") || is_word(token, "or"));
    is_group || is_negated || (has_connector && has_call)
}

fn operand_test(token: &str, query: Query<'_>) -> Result<Test, String> {
    if let Some(inner) = parenthesized(token) {
        let inner = js_trim(inner);
        if is_condition(inner) {
            return condition_test(&words(inner), query);
        }

        return feature_test(inner, query);
    }

    match query {
        Query::Media(_) => {
            let lower = token.to_lowercase();
            let known = MEDIA_TYPES.iter().find(|(name, _)| *name == lower);
            known
                .map(|(_, is_matching)| Test::Type(*is_matching))
                .ok_or_else(|| {
                    let supported = MEDIA_TYPES.map(|(name, _)| name).join(", ");
                    format!("the media type \"{token}\" is not supported (supported: {supported})")
                })
        }
        Query::Container => {
            if let Some(inner) = call_argument(token, "style") {
                return style_condition(inner);
            }

            if let Some(inner) = call_argument(token, "scroll-state") {
                return scroll_condition(inner);
            }

            Err(format!(
                "\"{token}\" is not something a container query asks (it asks a size in parentheses, style() or scroll-state())"
            ))
        }
        Query::Style | Query::Scroll => Err(format!(
            "\"{token}\" inside style() or scroll-state() needs parentheses of its own"
        )),
        Query::Branch => if_operand(token),
    }
}

// `style(...)`, `media(...)` or `supports(...)`, one term of the condition of an `if()`.
fn if_operand(token: &str) -> Result<Test, String> {
    if let Some(inner) = call_argument(token, "style") {
        return style_condition(inner);
    }

    if let Some(condition) = call_argument(token, "supports") {
        let is_supported = supports(condition) || supports(&format!("({condition})"));
        return Ok(Test::Type(is_supported));
    }

    let query = call_argument(token, "media").ok_or_else(|| {
        format!("\"{token}\" is not a condition: write style(), media(), supports() or else")
    })?;
    // `media(width > 100px)` leaves out the parentheses of a lone feature.
    let is_bare = !query.starts_with('(') && query.contains([':', '<', '>', '=']);
    let written = if is_bare {
        format!("({query})")
    } else {
        query.to_owned()
    };
    parse_media_query(&written).map(Test::Media)
}

// `scrollable: top`, `scrolled`, inside `scroll-state()`.
fn scroll_test(text: &str) -> Result<Test, String> {
    let (name, value) = text
        .split_once(':')
        .map_or((text, None), |(name, value)| (name, Some(js_trim(value))));
    ScrollTest::read(js_trim(name), value).map(Test::Scroll)
}

fn scroll_condition(inner: &str) -> Result<Test, String> {
    let inner = js_trim(inner);
    if is_condition(inner) {
        return condition_test(&words(inner), Query::Scroll);
    }

    scroll_test(inner)
}

fn style_condition(inner: &str) -> Result<Test, String> {
    let inner = js_trim(inner);
    if is_condition(inner) {
        return condition_test(&words(inner), Query::Style);
    }

    style_test(inner)
}

fn condition_test(tokens: &[&str], query: Query<'_>) -> Result<Test, String> {
    let first = tokens
        .first()
        .map_or_else(String::new, |token| token.to_lowercase());
    let is_negated = first == "not";
    let is_media = matches!(query, Query::Media(_));
    let is_prefixed = is_negated || (is_media && first == "only");
    let rest = tokens.get(usize::from(is_prefixed)..).unwrap_or_default();
    let mut operands = Vec::new();
    let mut connectors: Vec<String> = Vec::new();
    for (i_word, word) in rest.iter().enumerate() {
        let is_connector = i_word % 2 == 1;
        if is_connector {
            let connector = word.to_lowercase();
            if !connectors.contains(&connector) {
                connectors.push(connector);
            }

            continue;
        }

        let is_inner_negation = word.eq_ignore_ascii_case("not");
        if is_inner_negation {
            return Err(format!(
                "\"{}\" puts \"not\" inside a condition: give it parentheses of its own",
                tokens.join(" ")
            ));
        }

        operands.push(operand_test(word, query)?);
    }

    let written = tokens.join(" ");
    let has_foreign = connectors.iter().any(|word| word != "and" && word != "or");
    let is_even = rest.len() % 2 == 0;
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

/// [`parse_media_query`] with the `@custom-media` rules read so far.
pub fn parse_media_query_with(text: &str, custom: &CustomMedia) -> Result<MediaQuery, String> {
    if js_trim(text).is_empty() {
        return Ok(MediaQuery {
            queries: vec![Test::Type(true)],
            notes: Vec::new(),
        });
    }

    let mut query = MediaQuery {
        queries: Vec::new(),
        notes: Vec::new(),
    };
    for part in split_top(text, b',') {
        match condition_test(&words(part), Query::Media(custom)) {
            Ok(found) => query.queries.push(found),
            Err(error) => query.notes.push(error),
        }
    }

    let is_readable = !query.queries.is_empty();
    if is_readable {
        return Ok(query);
    }

    Err(query.notes.join("; "))
}

/// Reads an `@media` prelude: a comma list of queries, any of which may match.
///
/// # Errors
/// When no query of the list can be read, with the reason of each.
pub fn parse_media_query(text: &str) -> Result<MediaQuery, String> {
    parse_media_query_with(text, &CustomMedia::default())
}

/// Reads `--narrow (width < 500px)`: a name for a media query; `true` and `false` are queries here.
pub(crate) fn parse_custom_media(
    written: &str,
    custom: &CustomMedia,
) -> Result<(String, MediaQuery), String> {
    let named = identifier(written).filter(|(name, _)| name.starts_with(CUSTOM_PREFIX));
    let (name, length) = named.ok_or("write @custom-media --name <query>")?;
    let query = js_trim(written.get(length..).unwrap_or_default());
    let constant = match query.to_ascii_lowercase().as_str() {
        "true" => Some(true),
        "false" => Some(false),
        _ => None,
    };
    let read = match constant {
        Some(is_matching) => MediaQuery {
            queries: vec![Test::Type(is_matching)],
            notes: Vec::new(),
        },
        None => parse_media_query_with(query, custom)?,
    };
    Ok((name.into_owned(), read))
}

/// Reads the condition of a branch of an `if()`.
pub(crate) fn parse_if_condition(condition: &str) -> Result<MediaQuery, String> {
    let asked = condition_test(&words(condition), Query::Branch)?;
    Ok(MediaQuery {
        queries: vec![asked],
        notes: Vec::new(),
    })
}

// A container's name, and the condition after it.
fn named_container(text: &str) -> (Option<String>, &str) {
    let named = identifier(text).filter(|(name, length)| {
        let is_call = text.as_bytes().get(*length) == Some(&b'(');
        let is_reserved = RESERVED.iter().any(|word| name.eq_ignore_ascii_case(word));
        !is_call && !is_reserved
    });
    named.map_or((None, text), |(name, length)| {
        (
            Some(name.into_owned()),
            js_trim(text.get(length..).unwrap_or_default()),
        )
    })
}

/// Reads an `@container` prelude: a name, a condition on the container's size or style, or both.
///
/// # Errors
/// When the condition cannot be read, with the reason.
pub fn parse_container_query(prelude: &str) -> Result<ContainerQuery, String> {
    let (name, condition) = named_container(js_trim(prelude));
    let is_nameless = name.is_none() && condition.is_empty();
    if is_nameless {
        return Err("it needs a container's name or a condition".to_owned());
    }

    let asked = if condition.is_empty() {
        Test::Type(true)
    } else {
        condition_test(&words(condition), Query::Container)?
    };
    let test = MediaQuery {
        queries: vec![asked],
        notes: Vec::new(),
    };
    let needs = test.needs();
    Ok(ContainerQuery { name, test, needs })
}
