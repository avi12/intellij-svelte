//! The editor colour scheme: colours and text attributes.

use serde_json::Value;

use crate::json::{js_string, JsObject};
use crate::keys::{EDITOR_COLOR_KEYS, TEXT_ATTRIBUTES_KEYS};
use crate::model::{Context, ResolvedAttribute, ResolvedScheme, Side};
use crate::options::{TextAttributes, Undocumented, WrittenScheme};
use crate::resolve::color::editor_color;
use crate::Result;

const NONE: &str = "none";

/// The `effects` names, each at the index the colour scheme file calls it (`EFFECT_TYPE`).
const EFFECT_NAMES: [&str; 6] = [
    "boxed",
    "underline",
    "wave",
    "strikeout",
    "boldUnderline",
    "dotted",
];

/// The `FontStyle` words, each at its `fontType`: the style bits of `java.awt.Font`.
const FONT_STYLES: [&str; 4] = ["normal", "bold", "italic", "bold italic"];

fn position_of(names: &[&str], name: &str) -> Option<u8> {
    let index = names.iter().position(|candidate| *candidate == name)?;
    u8::try_from(index).ok()
}

// The effect's type and colour: there must be exactly one.
fn resolve_effect(
    effects: &JsObject<Value>,
    context: Context<'_>,
    place: &str,
) -> Result<(u8, String)> {
    let mut entries = effects.iter();
    let first = entries.next();
    let is_single = entries.next().is_none();
    let known = first
        .filter(|_| is_single)
        .and_then(|(name, color)| Some((name, color, position_of(&EFFECT_NAMES, name)?)));
    let Some((name, color, effect_type)) = known else {
        return Err(context.error(&format!(
            "{place}.effects needs exactly one of {}, for example {{ wave: \"#ff0000\" }}",
            EFFECT_NAMES.join(", ")
        )));
    };
    let effect_color = editor_color(context, color, &format!("{place}.effects.{name}"), false)?;
    Ok((effect_type, effect_color))
}

fn font_type_of(style: &Value, context: Context<'_>, place: &str) -> Result<u8> {
    let known = style
        .as_str()
        .and_then(|name| position_of(&FONT_STYLES, name));
    known.ok_or_else(|| {
        let listed: Vec<String> = FONT_STYLES
            .iter()
            .map(|name| format!("\"{name}\""))
            .collect();
        context.error(&format!(
            "{place}.fontStyle is \"{}\": use one of FontStyle ({})",
            js_string(style),
            listed.join(", ")
        ))
    })
}

fn resolve_attribute(
    (key, attribute): (&str, Option<&TextAttributes>),
    context: Context<'_>,
    is_undocumented: bool,
) -> Result<ResolvedAttribute> {
    let is_known = is_undocumented || TEXT_ATTRIBUTES_KEYS.contains(key);
    if !is_known {
        return Err(context.error(&format!(
            "editorScheme.attributes has no key \"{key}\": the IDE's text attribute keys are \
             listed in autocomplete"
        )));
    }

    let place = format!("editorScheme.attributes.{key}");
    let color = |value: Option<&Value>, part: &str| {
        value
            .map(|value| editor_color(context, value, &format!("{place}.{part}"), false))
            .transpose()
    };
    let font_type = attribute
        .and_then(|written| written.font_style.as_ref())
        .map(|style| font_type_of(style, context, &place))
        .transpose()?;
    let effect = attribute
        .and_then(|written| written.effects.as_ref())
        .map(|effects| resolve_effect(effects, context, &place))
        .transpose()?;
    let (effect_type, effect_color) = effect.unzip();
    let foreground = attribute.and_then(|written| written.foreground.as_ref());
    let background = attribute.and_then(|written| written.background.as_ref());
    let error_stripe = attribute.and_then(|written| written.error_stripe.as_ref());
    Ok(ResolvedAttribute {
        name: key.to_owned(),
        inherits_from: attribute.and_then(|written| written.inherits_from.clone()),
        foreground: color(foreground, "foreground")?,
        background: color(background, "background")?,
        font_type,
        error_stripe: color(error_stripe, "errorStripe")?,
        effect_type,
        effect_color,
    })
}

// The written colours with the undocumented ones over them, an overridden key keeping its place.
fn resolve_colors(
    written: Option<&JsObject<Value>>,
    undocumented: Option<&JsObject<Value>>,
    context: Context<'_>,
) -> Result<JsObject<String>> {
    let is_undocumented = |key: &str| undocumented.is_some_and(|colors| colors.contains_key(key));
    // A repeated key takes the later value and keeps the first place, as an object spread does
    let merged: JsObject<&Value> = written
        .into_iter()
        .chain(undocumented)
        .flat_map(JsObject::iter)
        .map(|(key, value)| (key.to_owned(), value))
        .collect();
    let resolved: Result<Vec<(String, String)>> = merged
        .iter()
        .map(|(key, value)| {
            let is_known = EDITOR_COLOR_KEYS.contains(key) || is_undocumented(key);
            if !is_known {
                return Err(context.error(&format!(
                    "editorScheme.colors has no key \"{key}\": the IDE's colours are listed in \
                     autocomplete, and one the IDE reads without listing it goes in \
                     undocumented.editorColors"
                )));
            }

            // `none` keeps the key with no colour: the scheme then stops inheriting it
            let is_none = value.as_str() == Some(NONE);
            let color = if is_none {
                String::new()
            } else {
                editor_color(context, value, &format!("editorScheme.colors.{key}"), true)?
            };
            Ok((key.to_owned(), color))
        })
        .collect();
    Ok(resolved?.into_iter().collect())
}

/// The editor color scheme of one side.
pub(crate) fn resolve_scheme(
    scheme: &WrittenScheme,
    undocumented: Option<&Undocumented>,
    name: &str,
    context: Context<'_>,
) -> Result<ResolvedScheme> {
    let colors = resolve_colors(
        scheme.colors.as_ref(),
        undocumented.and_then(|written| written.editor_colors.as_ref()),
        context,
    )?;
    let documented = scheme.attributes.iter().flat_map(JsObject::iter);
    let unlisted = undocumented
        .and_then(|written| written.editor_attributes.as_ref())
        .into_iter()
        .flat_map(JsObject::iter);
    let attributes = documented
        .map(|entry| (entry, false))
        .chain(unlisted.map(|entry| (entry, true)))
        .map(|((key, attribute), is_undocumented)| {
            resolve_attribute((key, attribute.as_ref()), context, is_undocumented)
        })
        .collect::<Result<Vec<_>>>()?;
    Ok(ResolvedScheme {
        name: name.to_owned(),
        is_dark: context.side == Side::Dark,
        colors,
        attributes,
    })
}
