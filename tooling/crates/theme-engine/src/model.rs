//! What a resolved theme is, where its files go, and what a colour is resolved against.

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::json::{stringify, JsObject, Object};
use crate::Error;

/// The side of a `light-dark(...)` pair a theme takes.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Side {
    Light,
    Dark,
}

impl Side {
    /// The key of a per-side value, and the suffix of a side's files.
    pub(crate) fn name(self) -> &'static str {
        match self {
            Self::Light => "light",
            Self::Dark => "dark",
        }
    }

    /// The word the IDE shows after the theme's name.
    pub(crate) fn title(self) -> &'static str {
        match self {
            Self::Light => "Light",
            Self::Dark => "Dark",
        }
    }
}

/// What a colour is resolved against: the file for errors, the side of `light-dark` pairs, and the
/// palette by name.
#[derive(Debug, Clone, Copy)]
pub(crate) struct Context<'a> {
    pub(crate) file: &'a str,
    pub(crate) side: Side,
    pub(crate) palette: Option<&'a JsObject<Value>>,
}

impl<'a> Context<'a> {
    /// An error about the theme file.
    pub(crate) fn error(self, message: &str) -> Error {
        Error::Build(format!("{}: {message}", self.file))
    }

    /// The palette entry of a name.
    pub(crate) fn palette_entry(self, name: &str) -> Option<&'a Value> {
        self.palette?.get(name)
    }

    /// The same context with no palette to name colours from.
    pub(crate) fn without_palette(self) -> Self {
        Self {
            palette: None,
            ..self
        }
    }
}

/// A text attribute with every colour a plain hex colour.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct ResolvedAttribute {
    /// The key of the attribute.
    pub name: String,
    /// The attribute it inherits from.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub inherits_from: Option<String>,
    /// Hex digits without `#`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub foreground: Option<String>,
    /// Hex digits without `#`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub background: Option<String>,
    /// The style bits of `java.awt.Font`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub font_type: Option<u8>,
    /// Hex digits without `#`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error_stripe: Option<String>,
    /// The `EFFECT_TYPE` of the scheme file.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub effect_type: Option<u8>,
    /// Hex digits without `#`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub effect_color: Option<String>,
}

/// An editor colour scheme with every colour resolved.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct ResolvedScheme {
    /// The scheme's name.
    pub name: String,
    /// Whether it is a dark scheme.
    pub is_dark: bool,
    /// The colours by key, empty for `none`.
    pub colors: JsObject<String>,
    /// The text attributes.
    pub attributes: Vec<ResolvedAttribute>,
}

/// A file of the project the plugin carries.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct ThemeResource {
    /// Where the project keeps it.
    pub source: String,
    /// Where the plugin does.
    pub resource: String,
}

/// One theme of the IDE, ready to be written.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ResolvedTheme {
    /// The id the IDE remembers it by.
    pub id: String,
    /// The file name without extension.
    pub slug: String,
    /// The name the IDE shows.
    pub name: String,
    /// Whether it is dark.
    pub is_dark: bool,
    /// What `.theme.json` holds, in the order it is written.
    pub json: Object,
    /// The editor colour scheme written in the theme.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub scheme: Option<ResolvedScheme>,
    /// The project's scheme file, when the theme names one.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub scheme_file: Option<String>,
    /// The pictures, icons and scheme to copy into the plugin.
    pub files: Vec<ThemeResource>,
}

/// Where the plugin keeps a theme's JSON.
pub(crate) fn theme_path(slug: &str) -> String {
    format!("/themes/{slug}.theme.json")
}

/// Where the colour scheme of a theme is, as the theme JSON names it.
pub(crate) fn scheme_path(slug: &str) -> String {
    format!("/colorSchemes/{slug}")
}

/// The message for a value that is not a color.
pub(crate) fn color_error(context: Context<'_>, place: &str, value: Option<&Value>) -> Error {
    context.error(&format!(
        "{place} is {}, which is not a colour: write #rrggbb, #rrggbbaa or light-dark(#light, \
         #dark), or the name of an entry of colors",
        stringify(value)
    ))
}

/// A name as a file name: lower case, words joined by dashes.
pub(crate) fn slug_of(text: &str) -> String {
    let lower = text.to_lowercase();
    let words: Vec<&str> = lower
        .split(|character: char| !character.is_ascii_lowercase() && !character.is_ascii_digit())
        .filter(|word| !word.is_empty())
        .collect();
    words.join("-")
}
