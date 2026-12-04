//! The i18n build steps.

use napi::Result;
use napi_derive::napi;
use toolchain::i18n;

use crate::answer::answer;

/// `{ root, config }` to `{ catalogs, prelude }`.
#[napi(js_name = "readI18n")]
pub fn read_i18n(input: String) -> Result<String> {
    answer(i18n::read_i18n_json(&input))
}

/// `{ pluginXml, catalogs, config }` to `{ pluginXml, files }`.
#[napi(js_name = "applyI18n")]
pub fn apply_i18n(input: String) -> Result<String> {
    answer(i18n::apply_i18n_json(&input))
}

/// `{ xml, catalogs, defaultLocale, bundle }` to `{ xml, files }`.
#[napi]
pub fn localize_plugin_xml(input: String) -> Result<String> {
    answer(i18n::localize_plugin_xml_json(&input))
}

/// `{ catalogs, defaultLocale }` to the problems.
#[napi]
pub fn catalog_problems(input: String) -> Result<String> {
    answer(i18n::catalog_problems_json(&input))
}

/// `{ catalog, sources }` to the names nothing uses.
#[napi]
pub fn unused_messages(input: String) -> Result<String> {
    answer(i18n::unused_messages_json(&input))
}

/// A catalog entry to its `.properties` value, as a JSON string.
#[napi]
pub fn bundle_value(input: String) -> Result<String> {
    answer(i18n::bundle_value_json(&input))
}

/// The lines of a bundle to the file's text, as a JSON string.
#[napi]
pub fn render_properties(input: String) -> Result<String> {
    answer(i18n::render_properties_json(&input))
}

/// The entry module with the prelude ahead of it.
#[napi]
#[must_use]
pub fn with_prelude(prelude: Option<String>, source: String) -> String {
    i18n::with_prelude(prelude.as_deref(), &source)
}
