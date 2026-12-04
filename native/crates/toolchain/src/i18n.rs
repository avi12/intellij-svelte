//! The i18n build: `chrome.i18n` catalogs (`_locales/<locale>/messages.json`) checked against the
//! default locale's, and `plugin.xml`'s `__MSG_name__` references moved into `.properties` bundles.
//! `src/toolchain/i18n.ts` calls it; the parts of `src/i18n` a plugin runs stay in TypeScript.

mod catalog;
mod format;
mod locale;
mod localize;
mod plan;
mod problems;
mod properties;
mod scan;
mod validate;

use serde::{Deserialize, Serialize};

pub use catalog::{Catalog, CatalogEntry, Catalogs, JsMap, Placeholder, SUBSTITUTION_LIMIT};
pub use format::format_message;
pub use locale::{bidi_of, locale_chain, normalize_locale, BidiDirection};
pub use localize::{localize_plugin_xml, LocalizeOptions, Localized, TextFile};
pub use plan::{
    apply_i18n, read_catalogs, read_i18n, with_prelude, AppliedI18n, I18nConfig, ReadI18n,
};
pub use problems::{catalog_problems, unused_messages};
pub use properties::{bundle_file, bundle_value, render_properties};
pub use validate::parse_catalog;

use crate::error::{from_json, to_json, Result};

/// The input of [`read_i18n_json`].
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ReadInput {
    root: String,
    #[serde(default)]
    config: I18nConfig,
}

/// `readI18n({ root, config })` → `{ catalogs, prelude }`.
pub fn read_i18n_json(input: &str) -> Result<String> {
    let ReadInput { root, config } = from_json(input)?;
    to_json(&read_i18n(&root, &config)?)
}

/// The input of [`apply_i18n_json`].
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct ApplyInput {
    plugin_xml: String,
    catalogs: Catalogs,
    #[serde(default)]
    config: I18nConfig,
}

/// `applyI18n({ pluginXml, catalogs, config })` → `{ pluginXml, files }`.
pub fn apply_i18n_json(input: &str) -> Result<String> {
    let ApplyInput {
        plugin_xml,
        catalogs,
        config,
    } = from_json(input)?;
    to_json(&apply_i18n(&plugin_xml, &catalogs, &config)?)
}

/// The input of [`localize_plugin_xml_json`].
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct LocalizeInput {
    xml: String,
    catalogs: Catalogs,
    default_locale: String,
    bundle: String,
}

/// `localizePluginXml({ xml, catalogs, defaultLocale, bundle })` → `{ xml, files }`.
pub fn localize_plugin_xml_json(input: &str) -> Result<String> {
    let LocalizeInput {
        xml,
        catalogs,
        default_locale,
        bundle,
    } = from_json(input)?;
    to_json(&localize_plugin_xml(LocalizeOptions {
        xml: &xml,
        catalogs: &catalogs,
        default_locale: &default_locale,
        bundle: &bundle,
    })?)
}

/// The input of [`catalog_problems_json`].
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct ProblemsInput {
    catalogs: Catalogs,
    default_locale: String,
}

/// `catalogProblems({ catalogs, defaultLocale })` → the problems.
pub fn catalog_problems_json(input: &str) -> Result<String> {
    let ProblemsInput {
        catalogs,
        default_locale,
    } = from_json(input)?;
    to_json(&catalog_problems(&catalogs, &default_locale))
}

/// The input of [`unused_messages_json`].
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct UnusedInput {
    catalog: Catalog,
    sources: Vec<String>,
}

/// `unusedMessages({ catalog, sources })` → the names nothing uses.
pub fn unused_messages_json(input: &str) -> Result<String> {
    let UnusedInput { catalog, sources } = from_json(input)?;
    to_json(&unused_messages(&catalog, &sources))
}

/// The input of [`parse_catalog_json`].
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ParseInput {
    text: String,
    file: String,
}

/// `parseCatalog({ text, file })` → the catalog.
pub fn parse_catalog_json(input: &str) -> Result<String> {
    let ParseInput { text, file } = from_json(input)?;
    to_json(&parse_catalog(&text, &file)?)
}

/// `renderProperties(lines)` → the file's text, as a JSON string.
pub fn render_properties_json(input: &str) -> Result<String> {
    let lines: JsMap<String> = from_json(input)?;
    to_json(&render_properties(
        lines
            .iter()
            .map(|(key, value)| (key.as_str(), value.as_str())),
    ))
}

/// `bundleValue(entry)` → the value in a `.properties` file, as a JSON string.
pub fn bundle_value_json(input: &str) -> Result<String> {
    let entry: CatalogEntry = from_json(input)?;
    to_json(&bundle_value(&entry))
}

/// What `formatMessage` takes as substitutions: one text or a list.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(untagged)]
pub enum Substitutions {
    /// One substitution, `$1`.
    One(String),
    /// `$1` onwards.
    Many(Vec<String>),
}

impl Substitutions {
    /// The substitutions as a list.
    pub fn as_list(&self) -> Vec<&str> {
        match self {
            Self::One(text) => vec![text.as_str()],
            Self::Many(texts) => texts.iter().map(String::as_str).collect(),
        }
    }
}

/// The input of [`format_message_json`].
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct FormatInput {
    entry: CatalogEntry,
    #[serde(default)]
    substitutions: Option<Substitutions>,
}

/// `formatMessage({ entry, substitutions })` → the text, as a JSON string.
pub fn format_message_json(input: &str) -> Result<String> {
    let FormatInput {
        entry,
        substitutions,
    } = from_json(input)?;
    let list = substitutions
        .as_ref()
        .map_or_else(Vec::new, Substitutions::as_list);
    to_json(&format_message(&entry, &list))
}
