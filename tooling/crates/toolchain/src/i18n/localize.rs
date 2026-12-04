//! `localizePluginXml`: the `__MSG_name__` references of `plugin.xml` moved into the resource
//! bundle the IDE reads, and one `.properties` file written per locale.

use indexmap::IndexMap;
use rayon::prelude::*;
use serde::{Deserialize, Serialize};

use crate::error::{Error, Result};
use crate::i18n::catalog::{CatalogEntry, Catalogs, JsMap};
use crate::i18n::locale::locale_chain;
use crate::i18n::properties::{bundle_file, bundle_value, render_properties};
use crate::i18n::scan::{attributes, open_tag_at, replace_references, tags, whole_reference};
use crate::javascript::text::{escape_xml, push_substituted, Matched};

/// Room for the `<resource-bundle>` element the localized descriptor gains.
const BUNDLE_TAG_ROOM: usize = 40;

/// A text file to write, by its path.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct TextFile {
    /// Where it goes.
    pub to: String,
    /// What it holds.
    pub text: String,
}

/// The localized descriptor and the bundle files.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Localized {
    /// `plugin.xml` with its references resolved or moved into the bundle.
    pub xml: String,
    /// One bundle file per locale, relative to the resources folder.
    pub files: Vec<TextFile>,
}

/// What the localization reads.
#[derive(Debug, Clone, Copy)]
pub struct LocalizeOptions<'input> {
    /// The descriptor.
    pub xml: &'input str,
    /// Every locale's catalog.
    pub catalogs: &'input Catalogs,
    /// The locale whose text is written into the descriptor.
    pub default_locale: &'input str,
    /// The bundle's qualified name, like `messages.PluginBundle`.
    pub bundle: &'input str,
}

/// The bundle key the IDE derives for a shown attribute: `action.<id>.text` and the like.
fn derived_key(tag: &str, id: &str, attribute: &str) -> Option<String> {
    let is_shown = matches!(tag, "action" | "group") && matches!(attribute, "text" | "description");
    is_shown.then(|| format!("{tag}.{id}.{attribute}"))
}

/// `text.replace(pattern, replacement)` with a string pattern: the first occurrence only.
fn replace_first(text: &str, pattern: &str, replacement: &str) -> String {
    let Some(found) = text.find(pattern) else {
        return text.to_owned();
    };
    let (before, rest) = text.split_at(found);
    let after = rest.get(pattern.len()..).unwrap_or_default();
    let mut out = String::with_capacity(text.len() + replacement.len());
    out.push_str(before);
    let matched = Matched {
        text: pattern,
        before,
        after,
        groups: &[],
    };
    push_substituted(&mut out, replacement, &matched);
    out.push_str(after);
    out
}

/// One localization: the default catalog's texts and the keys derived so far.
struct Localizer<'input> {
    options: LocalizeOptions<'input>,
    /// Derived bundle keys and the message each one takes, in the order they were first set.
    derived: IndexMap<String, &'input str>,
}

impl<'input> Localizer<'input> {
    /// The default locale's text of a message, as a bundle value.
    fn default_text(&self, name: &str) -> Result<String> {
        let LocalizeOptions {
            catalogs,
            default_locale,
            ..
        } = self.options;
        let entry = catalogs
            .get(default_locale)
            .and_then(|catalog| catalog.get(name));
        entry.map(bundle_value).ok_or_else(|| {
            Error::Build(format!(
                "__MSG_{name}__ is not in _locales/{default_locale}/messages.json; add the message there"
            ))
        })
    }

    /// One localizable tag with its references moved into the bundle.
    fn rewrite_tag(
        &mut self,
        tag: &str,
        tag_text: &str,
        attributes_text: &'input str,
    ) -> Result<String> {
        let found = attributes(attributes_text);
        let id = found
            .iter()
            .find(|attribute| attribute.name == "id")
            .map_or("", |attribute| attribute.value);
        let mut next = tag_text.to_owned();
        for attribute in &found {
            let Some(name) = whole_reference(attribute.value) else {
                continue;
            };
            if let Some(key) = derived_key(tag, id, attribute.name) {
                self.default_text(name)?;
                self.derived.insert(key, name);
                next = replace_first(&next, attribute.text, "");
                continue;
            }
            let is_tool_window_id = tag == "toolWindow" && attribute.name == "id";
            let is_display_name = attribute.name == "displayName";
            if is_tool_window_id {
                let title = self.default_text(name)?;
                self.derived.insert(
                    format!("toolwindow.stripe.{}", title.replace(' ', "_")),
                    name,
                );
                let replacement = format!(" id=\"{}\"", escape_xml(&title));
                next = replace_first(&next, attribute.text, &replacement);
            } else if is_display_name {
                self.default_text(name)?;
                next = replace_first(&next, attribute.text, &format!(" key=\"{name}\""));
            }
        }
        Ok(next)
    }

    /// The descriptor with every localizable tag rewritten.
    fn rewrite_tags(&mut self) -> Result<String> {
        let xml = self.options.xml;
        let mut out = String::with_capacity(xml.len());
        let mut copied = 0;
        for tag in tags(xml) {
            out.push_str(xml.get(copied..tag.range.start).unwrap_or_default());
            let tag_text = xml.get(tag.range.clone()).unwrap_or_default();
            out.push_str(&self.rewrite_tag(tag.name, tag_text, tag.attributes)?);
            copied = tag.range.end;
        }
        out.push_str(xml.get(copied..).unwrap_or_default());
        Ok(out)
    }

    /// The first catalog along the chain that has the message.
    fn entry_in(&self, chain: &[String], name: &str) -> Option<&'input CatalogEntry> {
        chain
            .iter()
            .find_map(|locale| self.options.catalogs.get(locale)?.get(name))
    }

    /// The bundle file of one locale.
    fn bundle_of(&self, locale: &str) -> TextFile {
        let LocalizeOptions {
            catalogs,
            default_locale,
            bundle,
            ..
        } = self.options;
        let chain = locale_chain(locale, default_locale);
        let default_names = catalogs
            .get(default_locale)
            .into_iter()
            .flat_map(|catalog| catalog.keys().map(String::as_str));
        let mut names: Vec<&str> = default_names.collect();
        for name in self.derived.values() {
            if !names.contains(name) {
                names.push(name);
            }
        }
        let mut lines: IndexMap<String, String> =
            IndexMap::with_capacity(names.len() + self.derived.len());
        let keyed = names.iter().map(|name| (*name, *name));
        let derived = self.derived.iter().map(|(key, name)| (key.as_str(), *name));
        for (key, name) in keyed.chain(derived) {
            if let Some(entry) = self.entry_in(&chain, name) {
                lines.insert(key.to_owned(), bundle_value(entry));
            }
        }
        let lines = JsMap::new(lines);
        TextFile {
            to: bundle_file(bundle, locale, locale == default_locale),
            text: render_properties(
                lines
                    .iter()
                    .map(|(key, value)| (key.as_str(), value.as_str())),
            ),
        }
    }
}

/// Adds `<resource-bundle>` after the `<idea-plugin>` opening tag unless the descriptor has one.
fn with_bundle(resolved: String, bundle: &str) -> String {
    if resolved.contains("<resource-bundle>") {
        return resolved;
    }
    let opening = resolved
        .match_indices("<idea-plugin")
        .find_map(|(found, _)| {
            let rest = resolved.get(found..)?;
            let (_name, attributes) = open_tag_at(rest, &["idea-plugin"])?;
            Some((found, "<idea-plugin".len() + attributes.len() + 1))
        });
    let Some((found, length)) = opening else {
        return resolved;
    };
    let (before, rest) = resolved.split_at(found);
    let (tag, after) = rest.split_at_checked(length).unwrap_or((rest, ""));
    let mut out = String::with_capacity(resolved.len() + bundle.len() + BUNDLE_TAG_ROOM);
    out.push_str(before);
    let replacement = format!("$1\n  <resource-bundle>{bundle}</resource-bundle>");
    let matched = Matched {
        text: tag,
        before,
        after,
        groups: &[tag],
    };
    push_substituted(&mut out, &replacement, &matched);
    out.push_str(after);
    out
}

/// Moves the references of `plugin.xml` into a resource bundle: shown texts of actions and groups
/// and tool window titles become bundle keys, `displayName` becomes `key`, any other reference the
/// default locale's text; a reference to a message the default catalog lacks stops the build.
pub fn localize_plugin_xml(options: LocalizeOptions<'_>) -> Result<Localized> {
    let mut localizer = Localizer {
        options,
        derived: IndexMap::new(),
    };
    let rewritten = localizer.rewrite_tags()?;
    let mut resolved = String::with_capacity(rewritten.len());
    replace_references(&mut resolved, &rewritten, |name| {
        localizer.default_text(name).map(|text| escape_xml(&text))
    })?;
    let locales: Vec<&String> = options.catalogs.keys().collect();
    let files = locales
        .into_par_iter()
        .map(|locale| localizer.bundle_of(locale))
        .collect();
    Ok(Localized {
        xml: with_bundle(resolved, options.bundle),
        files,
    })
}
