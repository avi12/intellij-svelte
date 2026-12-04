//! JSON in, JSON out: what the toolchain addon calls. Every input is
//! a type that refuses a field it does not know.

use rayon::prelude::*;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::json::{js_ordered_object, js_string, Object};
use crate::keys::PARENT_THEMES;
use crate::model::{scheme_path, theme_path};
use crate::options::ThemeOptions;
use crate::{
    read_theme_style, render_scheme_xml, render_theme_json, resolve_themes, Error, ResolvedScheme,
    ResolvedTheme, Result, ThemeRequest,
};

const NO_OPTIONS: &str = "a theme file exports its options: export const theme = defineTheme({ \
                          name: \"My Theme\", isDark: true })";

/// The input of [`read_theme_style_json`].
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct StyleInput {
    source: String,
    file: String,
}

/// The input of [`render_theme_json_json`].
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ThemeJsonInput {
    json: Object,
}

// One theme file as the theme entrypoint kind hands it over.
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
struct ThemeFile {
    theme: Object,
    // The text of a `.theme.svelte`, whose `<style>` holds the look
    source: Option<String>,
    entrypoint_name: String,
    plugin_id: String,
    vendor: String,
    file: String,
}

// A resolved theme with the texts the build writes for it and where the plugin keeps them.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct BuiltTheme {
    #[serde(flatten)]
    theme: ResolvedTheme,
    theme_json: String,
    theme_path: String,
    // Without `.xml`, as `bundledColorScheme` names it; present when the theme has a scheme
    #[serde(skip_serializing_if = "Option::is_none")]
    color_scheme_path: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    scheme_xml: Option<String>,
}

fn written<T: Serialize>(output: &T) -> Result<String> {
    Ok(serde_json::to_string(output)?)
}

/// `resolveThemes`: `{theme, entrypointName, pluginId, vendor, file}` to the resolved themes.
pub fn resolve_themes_json(input: &str) -> Result<String> {
    let request: ThemeRequest = serde_json::from_str(input)?;
    written(&resolve_themes(&request)?)
}

/// `readThemeStyle`: `{source, file}` to the parts of the options the stylesheet says.
pub fn read_theme_style_json(input: &str) -> Result<String> {
    let StyleInput { source, file } = serde_json::from_str(input)?;
    let style: Object = read_theme_style(&source, &file)?
        .into_iter()
        .filter_map(|(key, value)| Some((key, value?)))
        .collect();
    written(&js_ordered_object(style))
}

/// `renderThemeJson`: `{json}` to `{"text": ...}`.
pub fn render_theme_json_json(input: &str) -> Result<String> {
    let ThemeJsonInput { json } = serde_json::from_str(input)?;
    written(&serde_json::json!({ "text": render_theme_json(&json) }))
}

/// `renderSchemeXml`: a resolved scheme to `{"text": ...}`.
pub fn render_scheme_xml_json(input: &str) -> Result<String> {
    let scheme: ResolvedScheme = serde_json::from_str(input)?;
    written(&serde_json::json!({ "text": render_scheme_xml(&scheme) }))
}

// The options with what the stylesheet says merged in: each key in one of them.
fn with_style(mut theme: Object, source: &str, file: &str) -> Result<Object> {
    let style = read_theme_style(source, file)?;
    if let Some(twice) = style.keys().find(|key| theme.contains_key(*key)) {
        return Err(Error::Build(format!(
            "{file}: \"{twice}\" is in both defineTheme and <style>: keep it in one of them"
        )));
    }

    let said = style
        .into_iter()
        .filter_map(|(key, value)| Some((key, value?)));
    theme.extend(said);
    Ok(theme)
}

fn check_name(theme: &Object) -> Result<()> {
    let has_name = theme
        .get("name")
        .and_then(Value::as_str)
        .is_some_and(|name| !name.is_empty());
    if !has_name {
        return Err(Error::Build(NO_OPTIONS.to_owned()));
    }

    Ok(())
}

fn check_parent(theme: &ThemeOptions, file: &str) -> Result<()> {
    let Some(parent) = &theme.parent else {
        return Ok(());
    };
    let named = match parent.as_object() {
        Some(sides) => [sides.get("light"), sides.get("dark")],
        None => [Some(parent), None],
    };
    let unknown = named.into_iter().flatten().find(|name| {
        let is_known = PARENT_THEMES
            .iter()
            .any(|known| name.as_str() == Some(known));
        !is_known
    });
    match unknown {
        Some(name) => Err(Error::Build(format!(
            "{file}: parent is \"{}\", which is none of the IDE's themes: use {}",
            js_string(name),
            PARENT_THEMES.join(", ")
        ))),
        None => Ok(()),
    }
}

fn build_theme(input: ThemeFile) -> Result<Vec<BuiltTheme>> {
    check_name(&input.theme)?;
    let options = match &input.source {
        Some(source) => with_style(input.theme, source, &input.file)?,
        None => input.theme,
    };
    check_name(&options)?;
    let theme: ThemeOptions = serde_json::from_value(Value::Object(options))
        .map_err(|error| Error::Build(format!("{}: {error}", input.file)))?;
    check_parent(&theme, &input.file)?;
    let request = ThemeRequest {
        theme,
        entrypoint_name: input.entrypoint_name,
        plugin_id: input.plugin_id,
        vendor: input.vendor,
        file: input.file,
    };
    let built = resolve_themes(&request)?
        .into_iter()
        .map(|theme| BuiltTheme {
            theme_json: render_theme_json(&theme.json),
            theme_path: theme_path(&theme.slug),
            color_scheme_path: (theme.scheme.is_some() || theme.scheme_file.is_some())
                .then(|| scheme_path(&theme.slug)),
            scheme_xml: theme.scheme.as_ref().map(render_scheme_xml),
            theme,
        });
    Ok(built.collect())
}

/// What the theme entrypoint kind plans, for every theme file at once and in parallel: an array of
/// `{theme, source?, entrypointName, pluginId, vendor, file}` to one array of built themes per file.
/// The first file in the input's order that fails gives the error.
pub fn build_themes_json(input: &str) -> Result<String> {
    let files: Vec<ThemeFile> = serde_json::from_str(input)?;
    let built: Vec<Result<Vec<BuiltTheme>>> = files.into_par_iter().map(build_theme).collect();
    written(&built.into_iter().collect::<Result<Vec<_>>>()?)
}
