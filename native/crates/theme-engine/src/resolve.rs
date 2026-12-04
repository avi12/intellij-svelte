//! Turns what a theme file exports into the themes the IDE gets: one when `isDark` is given, a light
//! and a dark one when it is left out (each picking its side of every `light-dark` pair).

mod assets;
mod color;
mod components;
mod editor;

use serde::Deserialize;
use serde_json::Value;

use crate::json::{js_ordered_object, JsObject, Object};
use crate::model::{
    scheme_path, slug_of, Context, ResolvedScheme, ResolvedTheme, Side, ThemeResource,
};
use crate::options::{EditorScheme, ThemeOptions, WrittenScheme};
use crate::Result;

use assets::{resolve_backgrounds, resolve_icon_swaps, scheme_source};
use color::{is_hex_color, of_side, theme_color};
use components::{resolve_ui, with_bevel, with_island_border};
use editor::resolve_scheme;

const ICON_PALETTE_KEY: &str = "ColorPalette";

/// One theme file to resolve.
#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct ThemeRequest {
    /// The exported options.
    pub theme: ThemeOptions,
    /// The entrypoint's name, which names the files.
    pub entrypoint_name: String,
    /// The plugin's id.
    pub plugin_id: String,
    /// The plugin's vendor, the author when the theme names none.
    pub vendor: String,
    /// The file, named in errors.
    pub file: String,
}

// The named colours of one side; a colour written for the other side only is left out.
fn palette_of(theme: &ThemeOptions, context: Context<'_>) -> Result<JsObject<Value>> {
    let written = theme.colors.iter().flat_map(JsObject::iter);
    let resolved = written.filter_map(|(key, written)| {
        let value = of_side(written, context.side);
        let is_record = written.is_object() || written.is_array();
        let is_other_side_only = is_record && value.is_none();
        if is_other_side_only {
            return None;
        }

        let picked = theme_color(context, value, &format!("colors.{key}"));
        Some(picked.map(|color| (key.to_owned(), Value::from(color))))
    });
    Ok(resolved.collect::<Result<Vec<_>>>()?.into_iter().collect())
}

// The icon colours as the IDE's `ColorPalette`, palette names looked up.
fn icon_palette(theme: &ThemeOptions, context: Context<'_>) -> Result<Object> {
    let mut colors = Object::new();
    for (key, value) in theme.icon_colors.iter().flat_map(JsObject::iter) {
        let color = theme_color(context, Some(value), &format!("iconColors[\"{key}\"]"))?;
        let is_key = if key.starts_with('#') {
            is_hex_color(key)
        } else {
            key.contains('.')
        };
        if !is_key {
            return Err(context.error(&format!(
                "iconColors has the key \"{key}\": use Actions.<name>, Objects.<name> or #rrggbb"
            )));
        }

        let looked_up = context.palette_entry(color).cloned();
        colors.insert(
            key.to_owned(),
            looked_up.unwrap_or_else(|| Value::from(color)),
        );
    }

    Ok(colors)
}

// The scheme written in the theme; a per-side object with no file for the light side counts as one,
// an empty one, as it does for the TypeScript.
fn written_scheme(
    request: &ThemeRequest,
    name: &str,
    context: Context<'_>,
) -> Result<Option<ResolvedScheme>> {
    let empty = WrittenScheme::default();
    let written = match &request.theme.editor_scheme {
        Some(EditorScheme::Written(scheme)) => scheme,
        Some(EditorScheme::PerSide(per_side)) if per_side.light.is_none() => &empty,
        _ => return Ok(None),
    };
    resolve_scheme(written, request.theme.undocumented.as_ref(), name, context).map(Some)
}

fn id_of(request: &ThemeRequest, side: Side, slug: &str) -> String {
    let is_both = request.theme.is_dark.is_none();
    let written = request.theme.id.as_ref();
    let shared = written.and_then(Value::as_str).filter(|_| is_both);
    if let Some(id) = shared {
        return format!("{id}-{}", side.name());
    }

    let chosen = written
        .and_then(|id| of_side(id, side))
        .and_then(Value::as_str);
    chosen.map_or_else(
        || format!("{}.{slug}", request.plugin_id),
        ToOwned::to_owned,
    )
}

// What one side's theme is called: its file name without extension, and the name shown.
fn names_of(request: &ThemeRequest, side: Side) -> (String, String) {
    let base = slug_of(&request.entrypoint_name);
    let name = &request.theme.name;
    let is_both = request.theme.is_dark.is_none();
    if !is_both {
        return (base, name.clone());
    }

    (
        format!("{base}-{}", side.name()),
        format!("{name} {}", side.title()),
    )
}

// The components of one side: `ui`, the island border and the bevel.
fn components_of(
    request: &ThemeRequest,
    parent: Option<&Value>,
    context: Context<'_>,
) -> Result<Option<Object>> {
    let theme = &request.theme;
    let undocumented = theme
        .undocumented
        .as_ref()
        .and_then(|written| written.components.as_ref());
    let has_ui = theme.components.is_some() || undocumented.is_some();
    let components = has_ui
        .then(|| resolve_ui(theme.components.as_ref(), undocumented, context))
        .transpose()?;
    with_bevel(
        with_island_border(components, parent),
        theme.bevel.as_ref(),
        &request.file,
    )
}

fn owned_entry((key, value): (&str, &Value)) -> (String, Value) {
    (key.to_owned(), value.clone())
}

fn resolve_side(request: &ThemeRequest, side: Side) -> Result<ResolvedTheme> {
    let theme = &request.theme;
    let file = request.file.as_str();
    let bare = Context {
        file,
        side,
        palette: None,
    };
    let palette = palette_of(theme, bare)?;
    let context = Context {
        palette: Some(&palette),
        ..bare
    };
    let (slug, name) = names_of(request, side);
    let scheme_file = scheme_source(theme, side, file)?;
    let scheme = match scheme_file {
        Some(_) => None,
        None => written_scheme(request, &name, context)?,
    };
    let icon_colors = icon_palette(theme, context)?;
    let (icon_files, mut icons) = resolve_icon_swaps(theme, &slug, file)?;
    if !icon_colors.is_empty() {
        icons.insert(ICON_PALETTE_KEY.to_owned(), Value::Object(icon_colors));
    }

    let backgrounds = resolve_backgrounds(theme, &slug, file)?;
    let parent = theme
        .parent
        .as_ref()
        .and_then(|written| of_side(written, side));
    let components = components_of(request, parent, context)?;
    let has_scheme = scheme.is_some() || scheme_file.is_some();
    let scheme_resource = format!("{}.xml", scheme_path(&slug));
    let scheme_files = scheme_file.map(|source| ThemeResource {
        source: source.to_owned(),
        resource: scheme_resource.clone(),
    });
    let is_dark = side == Side::Dark;
    let author = theme.author.as_ref().unwrap_or(&request.vendor);
    let colors = theme
        .colors
        .as_ref()
        .map(|_| Value::Object(palette.iter().map(owned_entry).collect()));
    let head = [
        ("name", Some(Value::from(name.as_str()))),
        ("dark", Some(Value::from(is_dark))),
        ("author", Some(Value::from(author.as_str()))),
        ("parentTheme", parent.cloned()),
        (
            "editorScheme",
            has_scheme.then(|| Value::from(scheme_resource)),
        ),
        ("colors", colors),
        ("ui", components.map(Value::Object)),
        ("icons", (!icons.is_empty()).then(|| Value::Object(icons))),
    ];
    let mut json: Object = head
        .into_iter()
        .filter_map(|(key, value)| Some((key.to_owned(), value?)))
        .collect();
    json.extend(backgrounds.json);
    let mut files = backgrounds.images;
    files.extend(icon_files);
    files.extend(scheme_files);
    Ok(ResolvedTheme {
        id: id_of(request, side, &slug),
        scheme_file: scheme_file.map(ToOwned::to_owned),
        slug,
        name,
        is_dark,
        json: js_ordered_object(json),
        scheme,
        files,
    })
}

/// The themes of one theme file, the light one first.
pub fn resolve_themes(request: &ThemeRequest) -> Result<Vec<ResolvedTheme>> {
    let sides: &[Side] = match request.theme.is_dark {
        None => &[Side::Light, Side::Dark],
        Some(true) => &[Side::Dark],
        Some(false) => &[Side::Light],
    };
    sides
        .iter()
        .map(|&side| resolve_side(request, side))
        .collect()
}
