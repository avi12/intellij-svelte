//! The look of a theme from the `<style>` of a `.theme.svelte` file: `:root` holds the palette and
//! the background picture, a component's name styles it, `*` every component, `::editor` the
//! editor's colours and `::editor(KEY)` one of its text attributes.

mod css;
mod rules;
mod words;

use indexmap::IndexMap;
use serde_json::Value;
use style_engine::javascript::js_trim;

use crate::json::Object;
use crate::{Error, Result};

use css::{rules_of, Declaration};
use rules::{background, text_attributes, Place};
use words::{plain, ui_value};

const ROOT: &str = ":root";
const ALL: &str = "*";
const EDITOR: &str = "::editor";
const EMPTY_FRAME: &str = "::empty-frame";
const CUSTOM_PREFIX: &str = "--";

/// The parts of the theme options the stylesheet says; `None` is a key holding `undefined`, which
/// still counts as said.
pub type ThemeStyle = IndexMap<String, Option<Value>>;

#[derive(Default)]
struct Style {
    colors: Object,
    components: Object,
    wildcard: Object,
    editor_colors: Object,
    attributes: Object,
    pictures: ThemeStyle,
}

// The key of `::editor(KEY)`.
fn attribute_key(selector: &str) -> Option<&str> {
    let key = js_trim(selector.strip_prefix("::editor(")?.strip_suffix(')')?);
    let is_key = !key.is_empty()
        && key
            .chars()
            .all(|character| character.is_ascii_alphanumeric() || matches!(character, '_' | '.'));
    is_key.then_some(key)
}

// A component's name: `Button`, `Button.default`.
fn is_component(selector: &str) -> bool {
    selector.split('.').all(|part| {
        part.starts_with(|first: char| first.is_ascii_alphabetic())
            && part.chars().all(|character| {
                character.is_ascii_alphanumeric() || matches!(character, '_' | '-')
            })
    })
}

fn set_plain(into: &mut Object, declarations: &[Declaration]) {
    for Declaration { property, value } in declarations {
        into.insert(property.clone(), Value::from(plain(value)));
    }
}

impl Style {
    fn read_root(&mut self, place: Place<'_>, declarations: &[Declaration]) -> Result<()> {
        for Declaration { property, value } in declarations {
            if let Some(name) = property.strip_prefix(CUSTOM_PREFIX) {
                self.colors
                    .insert(name.to_owned(), Value::from(plain(value)));
            }
        }

        let others = declarations
            .iter()
            .filter(|declaration| !declaration.property.starts_with(CUSTOM_PREFIX));
        if let Some(picture) = background(place, others)? {
            self.pictures.insert("background".to_owned(), Some(picture));
        }

        Ok(())
    }

    fn read(&mut self, place: Place<'_>, declarations: &[Declaration]) -> Result<()> {
        if let Some(key) = attribute_key(place.selector) {
            let attributes = text_attributes(place, declarations)?;
            self.attributes.insert(key.to_owned(), attributes);
            return Ok(());
        }

        match place.selector {
            ROOT => self.read_root(place, declarations)?,
            EMPTY_FRAME => {
                let picture = background(place, declarations.iter())?;
                self.pictures
                    .insert("emptyFrameBackground".to_owned(), picture);
            }
            EDITOR => set_plain(&mut self.editor_colors, declarations),
            ALL => set_plain(&mut self.wildcard, declarations),
            selector if is_component(selector) => {
                for Declaration { property, value } in declarations {
                    self.components
                        .insert(format!("{selector}.{property}"), ui_value(value));
                }
            }
            selector => {
                return Err(Error::Build(format!(
                    "{}: \"{selector}\" is no selector of a theme: use :root, *, a component's \
                     name (Button.default), ::editor, ::editor(KEY) or ::empty-frame",
                    place.file
                )));
            }
        }

        Ok(())
    }

    fn into_options(mut self) -> ThemeStyle {
        if !self.wildcard.is_empty() {
            self.components
                .insert(ALL.to_owned(), Value::Object(self.wildcard));
        }

        let editor_scheme: Object = said([
            ("colors", self.editor_colors),
            ("attributes", self.attributes),
        ])
        .map(|(key, value)| (key.to_owned(), Value::Object(value)))
        .collect();
        let mut style: ThemeStyle = said([
            ("colors", self.colors),
            ("ui", self.components),
            ("editorScheme", editor_scheme),
        ])
        .map(|(key, value)| (key.to_owned(), Some(Value::Object(value))))
        .collect();
        style.extend(self.pictures);
        style
    }
}

// The entries the stylesheet says something about.
fn said<const COUNT: usize>(
    entries: [(&str, Object); COUNT],
) -> impl Iterator<Item = (&str, Object)> {
    entries.into_iter().filter(|(_, value)| !value.is_empty())
}

/// Reads the look of a theme from the text of a `.theme.svelte` file.
pub fn read_theme_style(source: &str, file: &str) -> Result<ThemeStyle> {
    let mut style = Style::default();
    for rule in rules_of(source, file)? {
        for selector in rule.prelude.split(',') {
            let place = Place {
                file,
                selector: js_trim(selector),
            };
            style.read(place, &rule.declarations)?;
        }
    }

    Ok(style.into_options())
}
