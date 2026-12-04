//! What the declarations of each kind of rule say.

use serde_json::{Map, Value};

use crate::json::Object;
use crate::stylesheet::css::Declaration;
use crate::stylesheet::words::{opacity_of, plain, url_of};
use crate::{Error, Result};

const SOLID: &str = "solid";

/// `text-decoration` words, with the effect of the editor each one is.
const DECORATIONS: [(&[&str], &str); 5] = [
    (&["underline", "wavy"], "wave"),
    (&["underline", "dotted"], "dotted"),
    (&["underline", "bold"], "boldUnderline"),
    (&["underline"], "underline"),
    (&["line-through"], "strikeout"),
];

/// What a rule is read with: the file, and its selector, for errors.
#[derive(Debug, Clone, Copy)]
pub(crate) struct Place<'a> {
    pub(crate) file: &'a str,
    pub(crate) selector: &'a str,
}

impl Place<'_> {
    fn error(self, message: &str) -> Error {
        Error::Build(format!("{}: {} {message}", self.file, self.selector))
    }

    fn unknown_property(self, property: &str, expected: &str) -> Error {
        self.error(&format!("has no property \"{property}\": use {expected}"))
    }
}

/// The picture a rule names, `None` when it names none.
pub(crate) fn background<'a>(
    place: Place<'_>,
    declarations: impl Iterator<Item = &'a Declaration>,
) -> Result<Option<Value>> {
    let mut image = None;
    let mut opacity = None;
    for Declaration { property, value } in declarations {
        match property.as_str() {
            "background-image" => {
                let address = url_of(value).ok_or_else(|| {
                    place.error(&format!(
                        "background-image is {value}: write url(\"images/x.png\")"
                    ))
                })?;
                image = Some(address);
            }
            "opacity" => opacity = Some(opacity_of(value)),
            other => return Err(place.unknown_property(other, "background-image and opacity")),
        }
    }

    Ok(image.map(|image| {
        let mut picture = Object::new();
        picture.insert("image".to_owned(), Value::from(image));
        if let Some(opacity) = opacity {
            picture.insert("opacity".to_owned(), opacity);
        }

        Value::Object(picture)
    }))
}

fn single(key: &str, value: &str) -> Value {
    Value::Object(Map::from_iter([(key.to_owned(), Value::from(value))]))
}

fn decoration(place: Place<'_>, value: &str) -> Result<Value> {
    let text = plain(value);
    let words: Vec<&str> = text.split_whitespace().collect();
    let matched = DECORATIONS
        .iter()
        .find(|(keywords, _)| keywords.iter().all(|keyword| words.contains(keyword)));
    let found = matched.and_then(|(keywords, effect)| {
        let color = words.iter().find(|word| {
            let is_solid = **word == SOLID;
            !is_solid && !keywords.contains(word)
        })?;
        Some(single(effect, color))
    });
    found.ok_or_else(|| {
        place.error(&format!(
            "text-decoration is \"{value}\": write underline or line-through (an underline may be \
             wavy, dotted or bold) and a colour"
        ))
    })
}

// The key of a text attribute a plain property sets.
fn attribute_key(property: &str) -> Option<&'static str> {
    match property {
        "color" => Some("foreground"),
        "background" | "background-color" => Some("background"),
        "--error-stripe" => Some("errorStripe"),
        "--inherits" => Some("inheritsFrom"),
        _ => None,
    }
}

/// The text attribute `::editor(KEY)` describes.
pub(crate) fn text_attributes(place: Place<'_>, declarations: &[Declaration]) -> Result<Value> {
    let mut attributes = Object::new();
    let mut font = Vec::new();
    for Declaration { property, value } in declarations {
        match property.as_str() {
            "font-weight" | "font-style" => font.push(value.as_str()),
            "text-decoration" => {
                attributes.insert("effects".to_owned(), decoration(place, value)?);
            }
            "outline" => {
                let text = plain(value);
                let color = text.split_whitespace().last().unwrap_or_default();
                attributes.insert("effects".to_owned(), single("boxed", color));
            }
            other => {
                let key = attribute_key(other).ok_or_else(|| {
                    place.unknown_property(
                        other,
                        "color, background-color, font-weight, font-style, text-decoration, \
                         outline, --error-stripe or --inherits",
                    )
                })?;
                attributes.insert(key.to_owned(), Value::from(plain(value)));
            }
        }
    }

    if !font.is_empty() {
        let words: Vec<&str> = ["bold", "italic"]
            .into_iter()
            .filter(|word| font.contains(word))
            .collect();
        let style = if words.is_empty() {
            "normal".to_owned()
        } else {
            words.join(" ")
        };
        attributes.insert("fontStyle".to_owned(), Value::from(style));
    }

    Ok(Value::Object(attributes))
}
