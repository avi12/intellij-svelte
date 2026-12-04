//! What `defineTheme` takes, as types that refuse what they do not know. A value whose mistake the
//! resolution names itself stays a [`Value`].

use serde::de::Error as _;
use serde::{Deserialize, Deserializer};
use serde_json::Value;

use crate::json::{present, JsObject};

/// The options of one theme file.
#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct ThemeOptions {
    /// The name the IDE shows.
    pub name: String,
    /// Whether the theme is dark; left out, the file makes both.
    pub is_dark: Option<bool>,
    /// The theme to build on, or one per side.
    #[serde(default, deserialize_with = "present")]
    pub parent: Option<Value>,
    /// The id, or one per side.
    #[serde(default, deserialize_with = "present")]
    pub id: Option<Value>,
    /// The bevelled outline of buttons and inputs.
    pub bevel: Option<Bevel>,
    /// The author; the plugin's vendor when left out.
    pub author: Option<String>,
    /// The palette.
    pub colors: Option<JsObject<Value>>,
    /// The look of the IDE's components.
    #[serde(rename = "ui")]
    pub components: Option<JsObject<Value>>,
    /// The editor colour scheme.
    pub editor_scheme: Option<EditorScheme>,
    /// Keys the IDE reads but does not list.
    pub undocumented: Option<Undocumented>,
    /// A picture behind the IDE's windows.
    pub background: Option<Background>,
    /// A picture on the empty frame.
    pub empty_frame_background: Option<Background>,
    /// The IDE's icons recoloured.
    pub icon_colors: Option<JsObject<Value>>,
    /// The IDE's icons replaced, by path.
    pub icons: Option<JsObject<String>>,
}

/// A picture behind the IDE's windows.
#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Background {
    /// A picture of the project.
    #[serde(default, deserialize_with = "present")]
    pub image: Option<Value>,
    /// 1 to 100.
    #[serde(default, deserialize_with = "present")]
    pub opacity: Option<Value>,
}

/// The bevelled outline.
#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Bevel {
    /// How far the cut reaches, in pixels.
    #[serde(default, deserialize_with = "present")]
    pub size: Option<Value>,
    /// The width of the outline.
    #[serde(default, deserialize_with = "present")]
    pub width: Option<Value>,
    /// `top,left,bottom,right`.
    pub button_padding: Option<String>,
    /// `top,left,bottom,right`.
    pub input_padding: Option<String>,
}

/// Keys the IDE reads but does not list.
#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Undocumented {
    /// `ui` keys.
    #[serde(rename = "ui")]
    pub components: Option<JsObject<Value>>,
    /// Editor colours.
    pub editor_colors: Option<JsObject<Value>>,
    /// Text attributes.
    pub editor_attributes: Option<JsObject<Option<TextAttributes>>>,
}

/// What one text attribute looks like.
#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct TextAttributes {
    /// The text colour.
    pub foreground: Option<Value>,
    /// The background colour.
    pub background: Option<Value>,
    /// A `FontStyle`.
    #[serde(default, deserialize_with = "present")]
    pub font_style: Option<Value>,
    /// One effect with its colour.
    pub effects: Option<JsObject<Value>>,
    /// The mark in the error stripe.
    pub error_stripe: Option<Value>,
    /// The attribute to inherit from.
    pub inherits_from: Option<String>,
}

/// A scheme written in the theme.
#[derive(Debug, Clone, Default, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct WrittenScheme {
    /// The named colours.
    pub colors: Option<JsObject<Value>>,
    /// The text attributes.
    pub attributes: Option<JsObject<Option<TextAttributes>>>,
}

/// A scheme file for each side.
#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct SchemePerSide {
    /// The light theme's file.
    pub light: Option<String>,
    /// The dark theme's file.
    pub dark: Option<String>,
}

/// The editor colour scheme: written here, one file, or one file per side.
#[derive(Debug, Clone)]
pub enum EditorScheme {
    /// One scheme file for every side.
    File(String),
    /// A scheme file per side.
    PerSide(SchemePerSide),
    /// The scheme itself.
    Written(Box<WrittenScheme>),
}

impl<'de> Deserialize<'de> for EditorScheme {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let written = Value::deserialize(deserializer)?;
        match written {
            Value::String(file) => Ok(Self::File(file)),
            Value::Object(entries) => {
                let is_per_side = entries.contains_key("light") || entries.contains_key("dark");
                let value = Value::Object(entries);
                if is_per_side {
                    serde_json::from_value(value).map(Self::PerSide)
                } else {
                    serde_json::from_value(value).map(Self::Written)
                }
                .map_err(D::Error::custom)
            }
            _ => Err(D::Error::custom(
                "editorScheme is a scheme written here or the name of a scheme file",
            )),
        }
    }
}
