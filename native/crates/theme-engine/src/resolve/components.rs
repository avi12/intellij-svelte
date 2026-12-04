//! The theme's `ui` colours, wildcards and the borders it asks for.

use indexmap::IndexMap;
use serde_json::Value;

use crate::json::{JsObject, Object};
use crate::keys::{UI_KEYS, WILDCARD_KEYS};
use crate::model::Context;
use crate::options::Bevel;
use crate::resolve::color::{of_side, theme_color, LIGHT_DARK_PREFIX};
use crate::{Error, Result};

const WILDCARD: &str = "*";
const ISLANDS_PREFIX: &str = "Islands";
const ISLAND_BORDER_KEY: &str = "Island.borderColor";
const TOOL_WINDOW_BACKGROUND_KEY: &str = "ToolWindow.background";

/// The host's border that draws the bevel (`host/.../themes/BevelBorder.kt`), and the keys it reads.
const BEVEL_BORDER: &str = "com.avi12.intellijsvelte.themes.BevelBorder";
const BEVEL_SIZE_KEY: &str = "IntellijSvelte.bevel.size";
const BEVEL_WIDTH_KEY: &str = "IntellijSvelte.bevel.width";
const BEVEL_BUTTON_KEY: &str = "IntellijSvelte.bevel.buttonInsets";
const BEVEL_INPUT_KEY: &str = "IntellijSvelte.bevel.inputInsets";
const BEVELLED: [&str; 7] = [
    "Button",
    "ComboBox",
    "TextField",
    "PasswordField",
    "FormattedTextField",
    "Spinner",
    "SearchFieldWithExtension",
];
const INSET_SIDES: usize = 4;

fn resolve_wildcard(section: &Value, context: Context<'_>) -> Result<Value> {
    let entries: Vec<(String, &Value)> = match section {
        Value::Object(entries) => entries
            .iter()
            .map(|(key, color)| (key.clone(), color))
            .collect(),
        Value::Array(items) => items
            .iter()
            .enumerate()
            .map(|(i_item, color)| (i_item.to_string(), color))
            .collect(),
        _ => {
            return Err(context
                .error("ui[\"*\"] is an object of colours: { selectionBackground: \"#3d4b6b\" }"))
        }
    };
    let listed: JsObject<&Value> = entries.into_iter().collect();
    let mut resolved = Object::new();
    for (key, color) in listed.iter() {
        let is_known = WILDCARD_KEYS.iter().any(|known| known == key);
        if !is_known {
            return Err(context.error(&format!(
                "ui[\"*\"] has no key \"{key}\": use {}",
                WILDCARD_KEYS.join(", ")
            )));
        }

        let picked = theme_color(context, Some(*color), &format!("ui[\"*\"].{key}"))?;
        resolved.insert(key.to_owned(), Value::from(picked));
    }

    Ok(Value::Object(resolved))
}

// A string of ui is a colour when it names one or starts with `#`; the others pass as written.
fn resolve_ui_value(context: Context<'_>, key: &str, written: &Value) -> Result<Option<Value>> {
    let value = of_side(written, context.side);
    let is_color = value.and_then(Value::as_str).is_some_and(|text| {
        text.starts_with('#')
            || text.starts_with(LIGHT_DARK_PREFIX)
            || context.palette_entry(text).is_some()
    });
    if !is_color {
        return Ok(value.cloned());
    }

    let picked = theme_color(context, value, &format!("ui[\"{key}\"]"))?;
    Ok(Some(Value::from(picked)))
}

/// The theme's `ui` object of one side.
pub(crate) fn resolve_ui(
    components: Option<&JsObject<Value>>,
    undocumented: Option<&JsObject<Value>>,
    context: Context<'_>,
) -> Result<Object> {
    // `None` is a key holding `undefined`, which keeps its place until the object is written
    let mut resolved = IndexMap::new();
    for (key, value) in components.into_iter().flat_map(JsObject::iter) {
        let is_wildcard = key == WILDCARD;
        let is_unknown = !is_wildcard && !UI_KEYS.contains(key);
        if is_unknown {
            return Err(context.error(&format!(
                "ui has no key \"{key}\": the IDE documents the keys in \
                 IntelliJPlatform.themeMetadata.json (autocomplete in ui lists them); run bun run \
                 gen:theme after changing the IDE"
            )));
        }

        let written = if is_wildcard {
            Some(resolve_wildcard(value, context)?)
        } else {
            resolve_ui_value(context, key, value)?
        };
        resolved.insert(key.to_owned(), written);
    }

    for (key, value) in undocumented.into_iter().flat_map(JsObject::iter) {
        resolved.insert(key.to_owned(), resolve_ui_value(context, key, value)?);
    }

    Ok(resolved
        .into_iter()
        .filter_map(|(key, value)| Some((key, value?)))
        .collect())
}

/// An Islands theme inherits all but the border of its islands, which should look like no border.
pub(crate) fn with_island_border(
    components: Option<Object>,
    parent: Option<&Value>,
) -> Option<Object> {
    let is_islands = parent
        .and_then(Value::as_str)
        .is_some_and(|name| name.starts_with(ISLANDS_PREFIX));
    let background = components
        .as_ref()
        .and_then(|entries| entries.get(TOOL_WINDOW_BACKGROUND_KEY))
        .filter(|_| is_islands)
        .cloned();
    let Some(background) = background else {
        return components;
    };
    let mut bordered = Object::new();
    bordered.insert(ISLAND_BORDER_KEY.to_owned(), background);
    bordered.extend(components.unwrap_or_default());
    Some(bordered)
}

fn is_pixels(value: &Value) -> bool {
    value.as_f64().is_some_and(|number| {
        let is_whole = number.fract() == 0.0;
        is_whole && number > 0.0
    })
}

// `top,left,bottom,right`, each a run of digits.
fn is_insets(text: &str) -> bool {
    let sides: Vec<&str> = text.split(',').collect();
    let has_sides = sides.len() == INSET_SIDES;
    has_sides
        && sides
            .iter()
            .all(|side| !side.is_empty() && side.bytes().all(|byte| byte.is_ascii_digit()))
}

fn check_padding(bevel: &Bevel, file: &str) -> Result<()> {
    let paddings = [&bevel.button_padding, &bevel.input_padding];
    match paddings.into_iter().flatten().find(|text| !is_insets(text)) {
        Some(padding) => Err(Error::Build(format!(
            "{file}: bevel padding is \"{padding}\": write top,left,bottom,right, for example \
             \"3,14,3,14\""
        ))),
        None => Ok(()),
    }
}

/// Adds the borders a bevelled theme asks for.
pub(crate) fn with_bevel(
    components: Option<Object>,
    bevel: Option<&Bevel>,
    file: &str,
) -> Result<Option<Object>> {
    let Some(bevel) = bevel else {
        return Ok(components);
    };
    let size = bevel.size.as_ref().filter(|size| is_pixels(size));
    let is_width_valid = bevel.width.as_ref().is_none_or(is_pixels);
    let Some(size) = size.filter(|_| is_width_valid) else {
        return Err(Error::Build(format!(
            "{file}: bevel needs a whole number of pixels for size and width, for example \
             {{ size: 7, width: 2 }}"
        )));
    };
    check_padding(bevel, file)?;
    let mut bevelled = components.unwrap_or_default();
    for component in BEVELLED {
        bevelled.insert(format!("{component}.border"), Value::from(BEVEL_BORDER));
    }

    bevelled.insert(BEVEL_SIZE_KEY.to_owned(), size.clone());
    let button = bevel.button_padding.clone().map(Value::from);
    let input = bevel.input_padding.clone().map(Value::from);
    let optional = [
        (BEVEL_WIDTH_KEY, bevel.width.clone()),
        (BEVEL_BUTTON_KEY, button),
        (BEVEL_INPUT_KEY, input),
    ];
    for (key, value) in optional {
        if let Some(value) = value {
            bevelled.insert(key.to_owned(), value);
        }
    }

    Ok(Some(bevelled))
}
