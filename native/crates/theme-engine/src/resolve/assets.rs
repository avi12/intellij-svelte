//! The files a theme brings: backgrounds, icon swaps and a scheme's own source.

use serde_json::{json, Value};

use crate::json::{stringify, JsObject, Object};
use crate::model::{slug_of, Side, ThemeResource};
use crate::options::{Background, EditorScheme, ThemeOptions};
use crate::{Error, Result};

const DEFAULT_OPACITY: u8 = 15;
const MAX_OPACITY: f64 = 100.0;
const IMAGE_EXTENSIONS: [&str; 4] = [".png", ".jpg", ".jpeg", ".svg"];
const SCHEME_EXTENSIONS: [&str; 2] = [".icls", ".xml"];

// The ending of the file name that is one of `extensions`, in any case, as written.
fn extension_of<'a>(file: &'a str, extensions: &[&str]) -> Option<&'a str> {
    extensions.iter().find_map(|extension| {
        let start = file.len().checked_sub(extension.len())?;
        file.get(start..)
            .filter(|ending| ending.eq_ignore_ascii_case(extension))
    })
}

/// The background images of a theme and what the theme JSON says of them.
#[derive(Debug, Default)]
pub(crate) struct Backgrounds {
    pub(crate) images: Vec<ThemeResource>,
    pub(crate) json: Object,
}

fn is_opacity(value: &Value) -> bool {
    value.as_f64().is_some_and(|number| {
        let is_whole = number.fract() == 0.0;
        is_whole && (1.0..=MAX_OPACITY).contains(&number)
    })
}

fn add_background(
    found: &mut Backgrounds,
    (key, background): (&str, &Background),
    slug: &str,
    file: &str,
) -> Result<()> {
    let image = background.image.as_ref();
    let named = image.and_then(Value::as_str);
    let Some((source, extension)) =
        named.and_then(|name| Some((name, extension_of(name, &IMAGE_EXTENSIONS)?)))
    else {
        return Err(Error::Build(format!(
            "{file}: {key}.image is {}: name a .png, .jpg or .svg file of the project",
            stringify(image)
        )));
    };
    let opacity = background
        .opacity
        .clone()
        .unwrap_or_else(|| Value::from(DEFAULT_OPACITY));
    if !is_opacity(&opacity) {
        return Err(Error::Build(format!(
            "{file}: {key}.opacity is {}: write a whole number from 1 to 100",
            stringify(Some(&opacity))
        )));
    }

    let name = format!(
        "themes/{slug}-{}{}",
        slug_of(key),
        extension.to_ascii_lowercase()
    );
    found.images.push(ThemeResource {
        source: source.to_owned(),
        resource: format!("/{name}"),
    });
    // The IDE reads it with ClassLoader.getResourceAsStream, which finds no path that starts with a slash
    found.json.insert(
        key.to_owned(),
        json!({ "image": name, "transparency": opacity, "fill": "scale", "anchor": "center" }),
    );
    Ok(())
}

/// The editor and empty-frame background images of one side.
pub(crate) fn resolve_backgrounds(
    theme: &ThemeOptions,
    slug: &str,
    file: &str,
) -> Result<Backgrounds> {
    let mut found = Backgrounds::default();
    let written = [
        ("background", &theme.background),
        ("emptyFrameBackground", &theme.empty_frame_background),
    ];
    for (key, background) in written {
        if let Some(background) = background {
            add_background(&mut found, (key, background), slug, file)?;
        }
    }

    Ok(found)
}

/// The scheme file a side names, or `None` for a scheme written in the theme itself.
pub(crate) fn scheme_source<'a>(
    theme: &'a ThemeOptions,
    side: Side,
    file: &str,
) -> Result<Option<&'a str>> {
    let chosen = match &theme.editor_scheme {
        Some(EditorScheme::File(chosen)) => Some(chosen),
        Some(EditorScheme::PerSide(per_side)) => match side {
            Side::Light => per_side.light.as_ref(),
            Side::Dark => per_side.dark.as_ref(),
        },
        Some(EditorScheme::Written(_)) | None => None,
    };
    let Some(chosen) = chosen else {
        return Ok(None);
    };
    let is_scheme = extension_of(chosen, &SCHEME_EXTENSIONS).is_some();
    if !is_scheme {
        return Err(Error::Build(format!(
            "{file}: editorScheme is \"{chosen}\": name an .icls or .xml file exported from the IDE"
        )));
    }

    Ok(Some(chosen))
}

/// The icons a theme swaps for the project's own: what to copy, and the swaps by path.
pub(crate) fn resolve_icon_swaps(
    theme: &ThemeOptions,
    slug: &str,
    file: &str,
) -> Result<(Vec<ThemeResource>, Object)> {
    let mut files = Vec::new();
    let mut swaps = Object::new();
    let icons = theme.icons.iter().flat_map(JsObject::iter);
    for (i_icon, (path, icon)) in icons.enumerate() {
        let is_bundled = icon.starts_with('/');
        if is_bundled {
            swaps.insert(path.to_owned(), Value::from(icon.as_str()));
            continue;
        }

        let is_svg = icon.to_lowercase().ends_with(".svg");
        if !is_svg {
            return Err(Error::Build(format!(
                "{file}: icons[\"{path}\"] is \"{icon}\": name an .svg file of the project"
            )));
        }

        let resource = format!("/themes/{slug}-icons/{i_icon}.svg");
        swaps.insert(path.to_owned(), Value::from(resource.as_str()));
        files.push(ThemeResource {
            source: icon.clone(),
            resource,
        });
    }

    Ok((files, swaps))
}
