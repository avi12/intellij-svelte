//! What the IDE says a theme may contain, and how its files say it.

#[cfg(test)]
mod tests;

use std::collections::VecDeque;

use indexmap::{IndexMap, IndexSet};
use regex::Regex;
use serde::de::IgnoredAny;
use serde::{Deserialize, Serialize};

use crate::error::{Error, Result};

/// The shape of the cached keys; a file of another version is read from the IDE again.
const VERSION: u32 = 3;
const WILDCARD: &str = "*";

/// One key a theme's `ui` accepts, as the IDE documents it.
#[derive(Debug, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) struct UiKey {
    pub(crate) key: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(crate) description: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(crate) since: Option<String>,
}

/// The `ui` keys, the `"*"` keys, and the keys of an editor colour scheme.
#[derive(Serialize, Deserialize)]
pub(crate) struct ThemeKeys {
    version: u32,
    pub(crate) build: String,
    #[serde(rename = "ui")]
    pub(crate) ui_keys: Vec<UiKey>,
    pub(crate) wildcard: Vec<String>,
    pub(crate) colors: Vec<String>,
    pub(crate) attributes: Vec<String>,
}

impl ThemeKeys {
    pub(crate) fn is_current(&self) -> bool {
        self.version == VERSION
    }
}

#[derive(Deserialize)]
struct UiMetadata {
    #[serde(rename = "ui")]
    ui_keys: Vec<UiKey>,
}

/// A value in a theme's `ui`: a section of more keys, or what a key is set to.
#[derive(Deserialize)]
#[serde(untagged)]
pub(crate) enum Node {
    Section(IndexMap<String, Node>),
    Value(IgnoredAny),
}

/// A `*.theme.json` the IDE ships, as far as the keys go.
#[derive(Deserialize)]
pub(crate) struct BundledTheme {
    #[serde(default, rename = "ui")]
    sections: IndexMap<String, Node>,
}

fn parse<'text, T: Deserialize<'text>>(name: &str, json: &'text str) -> Result<T> {
    serde_json::from_str(json).map_err(|source| Error::Json {
        name: name.to_owned(),
        source,
    })
}

/// The keys of `IntelliJPlatform.themeMetadata.json`, in file order.
pub(crate) fn ui_metadata(name: &str, json: &str) -> Result<Vec<UiKey>> {
    parse::<UiMetadata>(name, json).map(|metadata| metadata.ui_keys)
}

pub(crate) fn bundled_theme(name: &str, json: &str) -> Result<BundledTheme> {
    parse(name, json)
}

/// The keys the `"*"` section of the themes uses (`background`, `selectionForeground`), each once.
fn wildcard_keys(themes: &[BundledTheme]) -> Vec<String> {
    let keys: IndexSet<&String> = themes
        .iter()
        .filter_map(|theme| match theme.sections.get(WILDCARD) {
            Some(Node::Section(section)) => Some(section.keys()),
            _ => None,
        })
        .flatten()
        .collect();
    keys.into_iter().cloned().collect()
}

/// The keys the themes set in `ui`, nested sections written as dotted keys (`Button.arc`), each
/// once and without the `"*"` section. A theme's shallower keys come before its deeper ones.
fn bundled_ui_keys(themes: &[BundledTheme]) -> IndexSet<String> {
    let mut keys = IndexSet::new();
    for theme in themes {
        let mut pending = VecDeque::from([(String::new(), &theme.sections)]);
        while let Some((prefix, section)) = pending.pop_front() {
            for (name, child) in section {
                let is_wildcard = prefix.is_empty() && name == WILDCARD;
                if is_wildcard {
                    continue;
                }
                let key = if prefix.is_empty() {
                    name.clone()
                } else {
                    format!("{prefix}.{name}")
                };
                match child {
                    Node::Section(inner) => pending.push_back((key, inner)),
                    Node::Value(_) => {
                        keys.insert(key);
                    }
                }
            }
        }
    }
    keys
}

/// The named colours (`SELECTION_BACKGROUND`) and the text attribute names (`DEFAULT_KEYWORD`) of
/// the editor colour schemes in `xml`, the nested `FOREGROUND` and the like left out.
fn scheme_keys(xml: &str) -> Result<(Vec<String>, Vec<String>)> {
    let scheme = Regex::new(r"(?s)<scheme(?-u:\b).*?</scheme>")?;
    let colors_block = Regex::new(r"(?s)<colors>(.*?)</colors>")?;
    let attributes_block = Regex::new(r"(?s)<attributes>(.*?)</attributes>")?;
    let value_block = Regex::new(r"(?s)<value>.*?</value>")?;
    let option_name = Regex::new(r#"<option\s+name="([^"]+)""#)?;
    let names_into = |block: &str, into: &mut IndexSet<String>| {
        let names = option_name
            .captures_iter(block)
            .filter_map(|found| found.get(1));
        into.extend(names.map(|name| name.as_str().to_owned()));
    };
    let inside = |pattern: &Regex, text| {
        pattern
            .captures(text)
            .and_then(|found| found.get(1))
            .map_or("", |block| block.as_str())
    };
    let mut colors = IndexSet::new();
    let mut attributes = IndexSet::new();
    for found in scheme.find_iter(xml) {
        names_into(inside(&colors_block, found.as_str()), &mut colors);
        let block = inside(&attributes_block, found.as_str());
        names_into(&value_block.replace_all(block, ""), &mut attributes);
    }
    Ok((
        colors.into_iter().collect(),
        attributes.into_iter().collect(),
    ))
}

/// The keys of a build: the documented ones, then those only the bundled themes use.
pub(crate) fn assemble(
    build: String,
    documented: Vec<UiKey>,
    themes: &[BundledTheme],
    schemes: &str,
) -> Result<ThemeKeys> {
    let mut used = bundled_ui_keys(themes);
    for one in &documented {
        used.shift_remove(&one.key);
    }
    let mut ui_keys = documented;
    ui_keys.extend(used.into_iter().map(|key| UiKey {
        key,
        description: None,
        since: None,
    }));
    let (colors, attributes) = scheme_keys(schemes)?;
    Ok(ThemeKeys {
        version: VERSION,
        build,
        ui_keys,
        wildcard: wildcard_keys(themes),
        colors,
        attributes,
    })
}
