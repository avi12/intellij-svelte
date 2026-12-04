//! The checks of `declarative` that its types cannot carry: extensions against the generated tables
//! (put in the order zod gives them), the refinements, lengths and patterns, each issue as
//! `path: message` with zod's message.

use serde_json::{Number, Value};

use crate::error::{Error, Result};
use crate::javascript::text::is_word_byte;
use crate::manifest::declarative::{Declarative, Dependency, Extension, Extensions};
use crate::manifest::points::{point_table, Attribute, Point, PointTable, ValueType};

/// How many known names an unknown key's message lists in full.
const LISTED_AT_MOST: usize = 20;
/// The length of a `YYYYMMDD` date.
const DATE_LENGTH: usize = 8;
/// The largest integer a JavaScript number holds exactly, `Number.MAX_SAFE_INTEGER`.
const MAX_SAFE_INTEGER: f64 = 9_007_199_254_740_991.0;

/// An issue at a path.
fn issue(path: &str, message: &str) -> Error {
    Error::Build(format!("{path}: {message}"))
}

/// zod's issue for text shorter than `min`.
fn check_length(text: &str, min: usize, path: &str) -> Result<()> {
    let is_long_enough = text.encode_utf16().count() >= min;
    if is_long_enough {
        return Ok(());
    }
    Err(issue(
        path,
        &format!("Too small: expected string to have >={min} characters"),
    ))
}

/// Checks that each text of a list is not empty.
fn check_filled<'text>(texts: impl IntoIterator<Item = (&'text str, String)>) -> Result<()> {
    texts
        .into_iter()
        .try_for_each(|(text, path)| check_length(text, 1, &path))
}

/// `unknownKeyError` of `point-schema.ts`: the unknown keys, and what the object does accept.
fn unknown_keys(keys: &[&str], subject: &str, known: &[&str]) -> String {
    let words: Vec<String> = keys
        .iter()
        .map(|key| key.rsplit('.').next().unwrap_or(key).to_lowercase())
        .collect();
    let is_short = known.len() <= LISTED_AT_MOST;
    let mut listed: Vec<&str> = if is_short {
        known.to_vec()
    } else {
        known
            .iter()
            .copied()
            .filter(|name| {
                let lower = name.to_lowercase();
                words.iter().any(|word| lower.contains(word.as_str()))
            })
            .collect()
    };
    listed.sort_unstable();
    let hint = if listed.is_empty() {
        "the editor's autocomplete lists them".to_owned()
    } else {
        listed.join(", ")
    };
    let quoted: Vec<String> = keys.iter().map(|key| format!("\"{key}\"")).collect();
    format!("{} is not {subject}; there is: {hint}", quoted.join(", "))
}

/// What zod calls a value's type in an issue.
const fn kind_of(value: &Value) -> &'static str {
    match value {
        Value::Null => "null",
        Value::Bool(_) => "boolean",
        Value::Number(_) => "number",
        Value::String(_) => "string",
        Value::Array(_) => "array",
        Value::Object(_) => "object",
    }
}

/// An integer as JavaScript holds it: a whole number within the safe range, written without a
/// fraction.
fn safe_integer(number: &Number) -> Option<Value> {
    let is_integral = number.is_i64() || number.is_u64();
    if is_integral {
        let value = number.as_f64()?;
        return (value.abs() <= MAX_SAFE_INTEGER).then(|| Value::Number(number.clone()));
    }
    let value = number.as_f64()?;
    let is_whole = value.fract() == 0.0 && value.abs() <= MAX_SAFE_INTEGER;
    if !is_whole {
        return None;
    }
    let text = format!("{value:.0}");
    text.parse::<i64>().ok().map(Value::from)
}

/// What zod calls an attribute's type in an issue.
const fn expected_of(attribute: &Attribute) -> &'static str {
    match attribute.value_type {
        ValueType::String => "string",
        ValueType::Boolean => "boolean",
        ValueType::Integer => "int",
    }
}

/// One attribute's value checked against its type, as zod's output holds it.
fn check_value(value: &Value, attribute: &Attribute, path: &str) -> Result<Value> {
    let expected = expected_of(attribute);
    let mismatch = || {
        issue(
            path,
            &format!(
                "Invalid input: expected {expected}, received {}",
                kind_of(value)
            ),
        )
    };
    match (attribute.value_type, value) {
        (ValueType::Boolean, Value::Bool(_)) => Ok(value.clone()),
        (ValueType::Integer, Value::Number(number)) => safe_integer(number).ok_or_else(mismatch),
        (ValueType::String, Value::String(text)) => {
            if let Some(values) = &attribute.values {
                if !values.contains(text) {
                    let options: Vec<String> = values
                        .iter()
                        .map(|option| format!("\"{option}\""))
                        .collect();
                    let message = format!("Invalid option: expected one of {}", options.join("|"));
                    return Err(issue(path, &message));
                }
            }
            check_length(text, attribute.min_length.unwrap_or(0), path)?;
            Ok(value.clone())
        }
        _ => Err(mismatch()),
    }
}

/// One extension checked against its point, its attributes in the point's order.
fn check_extension(
    extension: &Extension,
    name: &str,
    point: &Point,
    path: &str,
) -> Result<Extension> {
    let unknown: Vec<&str> = extension
        .keys()
        .map(String::as_str)
        .filter(|key| !point.attributes.contains_key(*key))
        .collect();
    if !unknown.is_empty() {
        let known: Vec<&str> = point.attributes.keys().map(String::as_str).collect();
        let subject = format!("an attribute of {name}");
        return Err(issue(path, &unknown_keys(&unknown, &subject, &known)));
    }
    let mut checked = Extension::with_capacity(extension.len());
    for (key, attribute) in &point.attributes {
        let path_at = format!("{path}.{key}");
        let Some(value) = extension.get(key) else {
            if attribute.is_required {
                let message = format!(
                    "Invalid input: expected {}, received undefined",
                    expected_of(attribute)
                );
                return Err(issue(&path_at, &message));
            }
            continue;
        };
        checked.insert(key.clone(), check_value(value, attribute, &path_at)?);
    }
    Ok(checked)
}

/// Extensions checked against the generated tables, points and attributes in schema order.
fn check_extensions(extensions: &Extensions, table: &PointTable, path: &str) -> Result<Extensions> {
    let unknown: Vec<&str> = extensions
        .keys()
        .map(String::as_str)
        .filter(|name| !table.points.contains_key(*name))
        .collect();
    if !unknown.is_empty() {
        let known: Vec<&str> = table.points.keys().map(String::as_str).collect();
        let subject = format!(
            "an extension point of {} that needs no class (one that takes a class is not declarative)",
            table.model_build
        );
        return Err(issue(path, &unknown_keys(&unknown, &subject, &known)));
    }
    let mut checked = Extensions::with_capacity(extensions.len());
    for (name, point) in &table.points {
        let Some(entries) = extensions.get(name) else {
            continue;
        };
        let list = entries
            .iter()
            .enumerate()
            .map(|(index, entry)| {
                check_extension(entry, name, point, &format!("{path}.{name}.{index}"))
            })
            .collect::<Result<Vec<_>>>()?;
        checked.insert(name.clone(), list);
    }
    Ok(checked)
}

/// Whether a config file is a file name in `META-INF`: `/^[\w.-]+\.xml$/u`.
fn is_config_file(name: &str) -> bool {
    name.strip_suffix(".xml").is_some_and(|stem| {
        !stem.is_empty()
            && stem
                .bytes()
                .all(|byte| is_word_byte(byte) || byte == b'.' || byte == b'-')
    })
}

/// One dependency checked, its extensions in schema order.
fn check_dependency(dependency: &mut Dependency, table: &PointTable, path: &str) -> Result<()> {
    check_length(&dependency.plugin, 1, &format!("{path}.plugin"))?;
    if let Some(extensions) = &dependency.extensions {
        dependency.extensions = Some(check_extensions(
            extensions,
            table,
            &format!("{path}.extensions"),
        )?);
    }
    if let Some(file) = &dependency.config_file {
        if !is_config_file(file) {
            let message = "a config file is a file name in META-INF, like css-support.xml";
            return Err(issue(&format!("{path}.configFile"), message));
        }
    }
    let has_descriptor = dependency.extensions.is_some() || dependency.config_file.is_some();
    let is_misplaced = !dependency.is_optional && has_descriptor;
    if is_misplaced {
        let message =
            "extensions and configFile belong to an optional dependency: add isOptional: true";
        return Err(issue(path, message));
    }
    let has_both = dependency.extensions.is_some() && dependency.config_file.is_some();
    if has_both {
        let message = "an optional dependency has one descriptor: give extensions (the build writes it) or configFile, not both";
        return Err(issue(path, message));
    }
    Ok(())
}

/// Whether a text is digits only, at least one.
fn is_digits(text: &str) -> bool {
    !text.is_empty() && text.bytes().all(|byte| byte.is_ascii_digit())
}

/// Whether a text reads as an absolute URL: a scheme, a colon and more.
fn is_url(text: &str) -> bool {
    let Some((scheme, rest)) = text.split_once(':') else {
        return false;
    };
    let mut bytes = scheme.bytes();
    let starts_with_letter = bytes.next().is_some_and(|byte| byte.is_ascii_alphabetic());
    let is_scheme =
        bytes.all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'+' | b'-' | b'.'));
    starts_with_letter && is_scheme && !rest.is_empty()
}

/// The texts and refinements of the parts beside extensions and dependencies.
fn check_rest(declarative: &Declarative) -> Result<()> {
    for (i, text) in declarative.incompatible_with.iter().flatten().enumerate() {
        check_length(text, 1, &format!("incompatibleWith.{i}"))?;
    }
    let single = [
        (declarative.resource_bundle.as_deref(), "resourceBundle"),
        (declarative.change_notes.as_deref(), "changeNotes"),
    ];
    check_filled(
        single
            .iter()
            .filter_map(|(text, path)| text.map(|text| (text, (*path).to_owned()))),
    )?;
    if let Some(url) = &declarative.url {
        if !is_url(url) {
            return Err(issue("url", "Invalid URL"));
        }
    }
    if let Some(product) = &declarative.product_descriptor {
        check_length(&product.code, 1, "productDescriptor.code")?;
        let is_date = product.release_date.len() == DATE_LENGTH && is_digits(&product.release_date);
        if !is_date {
            let message = "a release date is YYYYMMDD, like 20260131";
            return Err(issue("productDescriptor.releaseDate", message));
        }
        if !is_digits(&product.release_version) {
            let message = "a release version is digits, like 20261";
            return Err(issue("productDescriptor.releaseVersion", message));
        }
    }
    let listeners = [
        (
            "applicationListeners",
            declarative.application_listeners.as_ref(),
        ),
        ("projectListeners", declarative.project_listeners.as_ref()),
    ];
    for (name, list) in listeners {
        for (i, listener) in list.into_iter().flatten().enumerate() {
            check_length(&listener.topic, 1, &format!("{name}.{i}.topic"))?;
            check_length(&listener.class, 1, &format!("{name}.{i}.class"))?;
        }
    }
    for (i, point) in declarative.extension_points.iter().flatten().enumerate() {
        let path = format!("extensionPoints.{i}");
        let texts = [
            Some((point.name.as_str(), "name")),
            point.interface.as_deref().map(|text| (text, "interface")),
            point.bean_class.as_deref().map(|text| (text, "beanClass")),
        ];
        check_filled(
            texts
                .into_iter()
                .flatten()
                .map(|(text, key)| (text, format!("{path}.{key}"))),
        )?;
        for (j, clause) in point.with.iter().flatten().enumerate() {
            let path_at = format!("{path}.with.{j}");
            let texts = [
                clause.attribute.as_deref().map(|text| (text, "attribute")),
                clause.tag.as_deref().map(|text| (text, "tag")),
                Some((clause.implements.as_str(), "implements")),
            ];
            check_filled(
                texts
                    .into_iter()
                    .flatten()
                    .map(|(text, key)| (text, format!("{path_at}.{key}"))),
            )?;
        }
        let is_ambiguous = point.interface.is_some() == point.bean_class.is_some();
        if is_ambiguous {
            return Err(issue(
                &path,
                "an extension point has either interface or beanClass",
            ));
        }
    }
    Ok(())
}

/// `declarativeSchema.parse`: `declarative` checked, its extensions in the order zod gives them.
pub fn check_declarative(mut declarative: Declarative) -> Result<Declarative> {
    let table = point_table()?;
    if let Some(extensions) = &declarative.extensions {
        declarative.extensions = Some(check_extensions(extensions, table, "extensions")?);
    }
    for (i, dependency) in declarative.depends.iter_mut().flatten().enumerate() {
        check_dependency(dependency, table, &format!("depends.{i}"))?;
    }
    check_rest(&declarative)?;
    Ok(declarative)
}
