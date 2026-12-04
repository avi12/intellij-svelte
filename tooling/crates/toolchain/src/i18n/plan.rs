//! The i18n step of a build: the project's catalogs read and checked, the prelude that installs
//! them ahead of the entry module, and the bundle files `plugin.xml` points at.

use std::fmt::Write as _;
use std::fs;
use std::path::Path;

use indexmap::IndexMap;
use rayon::prelude::*;
use serde::{Deserialize, Serialize};

use crate::error::{Error, Result};
use crate::i18n::catalog::{Catalogs, JsMap};
use crate::i18n::localize::{localize_plugin_xml, LocalizeOptions, TextFile};
use crate::i18n::problems::catalog_problems;
use crate::i18n::validate::parse_catalog;
use crate::javascript::path;
use crate::manifest::HostPlace;

/// The file each locale folder holds.
const CATALOG_FILE: &str = "messages.json";

/// The `i18n` option of the build.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct I18nConfig {
    /// The locale whose catalog every other agrees with and whose text the descriptor shows.
    #[serde(default = "I18nConfig::default_locale")]
    pub default_locale: String,
    /// The folder of the locale folders, relative to the project.
    #[serde(rename = "dir", default = "I18nConfig::default_directory")]
    pub directory: String,
    /// The qualified name of the resource bundle.
    #[serde(default = "I18nConfig::default_bundle")]
    pub bundle: String,
}

impl I18nConfig {
    fn default_locale() -> String {
        "en".to_owned()
    }

    fn default_directory() -> String {
        "_locales".to_owned()
    }

    fn default_bundle() -> String {
        "messages.PluginBundle".to_owned()
    }
}

impl Default for I18nConfig {
    fn default() -> Self {
        Self {
            default_locale: Self::default_locale(),
            directory: Self::default_directory(),
            bundle: Self::default_bundle(),
        }
    }
}

/// Every locale folder's `messages.json` under `root/dir`, read and checked in parallel; the
/// default locale's must exist.
pub fn read_catalogs(root: &str, directory: &str, default_locale: &str) -> Result<Catalogs> {
    let base = path::resolve(&[root, directory]);
    let default_file = path::join(&[&base, default_locale, CATALOG_FILE]);
    if !Path::new(&default_file).exists() {
        return Err(Error::Build(format!(
            "i18n.defaultLocale is \"{default_locale}\" but {default_file} does not exist; write the default catalog there"
        )));
    }
    let mut locales: Vec<(String, String)> = Vec::new();
    for item in fs::read_dir(&base).map_err(|error| Error::Build(format!("{base}: {error}")))? {
        let item = item.map_err(|error| Error::Build(format!("{base}: {error}")))?;
        let name = item.file_name().to_string_lossy().into_owned();
        let file = path::join(&[&base, &name, CATALOG_FILE]);
        let is_locale = item.path().is_dir() && Path::new(&file).exists();
        if is_locale {
            locales.push((name, file));
        }
    }
    // libuv lists a folder sorted by name except on Windows, where the file system's order stands
    if !cfg!(windows) {
        locales.sort_unstable_by(|(left, _), (right, _)| left.cmp(right));
    }
    let catalogs = locales
        .into_par_iter()
        .map(|(name, file)| {
            let text = fs::read_to_string(&file)
                .map_err(|error| Error::Build(format!("{file}: {error}")))?;
            Ok((name, parse_catalog(&text, &file)?))
        })
        .collect::<Result<IndexMap<_, _>>>()?;
    Ok(JsMap::new(catalogs))
}

/// The catalogs and the prelude that installs them.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ReadI18n {
    /// Every locale's catalog.
    pub catalogs: Catalogs,
    /// The module text that imports the catalogs, configures `i18n` and accepts their hot updates.
    pub prelude: String,
}

/// A JavaScript string literal of a text, as `JSON.stringify` writes it.
fn quoted(text: &str) -> String {
    serde_json::to_string(text).unwrap_or_default()
}

/// The prelude for the catalogs.
fn prelude_of(catalogs: &Catalogs, root: &str, config: &I18nConfig) -> String {
    let files: Vec<String> = catalogs
        .keys()
        .map(|locale| {
            quoted(
                &path::resolve(&[root, &config.directory, locale, CATALOG_FILE]).replace('\\', "/"),
            )
        })
        .collect();
    let locales: Vec<String> = catalogs.keys().map(|locale| quoted(locale)).collect();
    let configure = format!(
        "i18n.configure({{ defaultLocale: {}, catalogs }});",
        quoted(&config.default_locale)
    );
    let mut out = String::from("import { i18n } from \"intellij-svelte/i18n\";\n");
    for (i, file) in files.iter().enumerate() {
        let _ = writeln!(out, "import catalog{i} from {file};");
    }
    let table: Vec<String> = locales
        .iter()
        .enumerate()
        .map(|(index, locale)| format!("{locale}: catalog{index}"))
        .collect();
    let _ = writeln!(out, "const catalogs = {{ {} }};", table.join(", "));
    let _ = writeln!(out, "{configure}");
    let _ = writeln!(
        out,
        "import.meta.hot?.accept([{}], modules => {{",
        files.join(", ")
    );
    let _ = writeln!(out, "  const locales = [{}];", locales.join(", "));
    out.push_str("  for (const [index, module] of modules.entries()) {\n");
    out.push_str("    const locale = locales[index];\n");
    out.push_str(
        "    if (module?.default && locale !== undefined) catalogs[locale] = module.default;\n",
    );
    out.push_str("  }\n");
    let _ = write!(out, "  {configure}\n}});");
    out
}

/// Reads a project's catalogs, stops the build when they disagree, and writes the prelude.
pub fn read_i18n(root: &str, config: &I18nConfig) -> Result<ReadI18n> {
    let catalogs = read_catalogs(root, &config.directory, &config.default_locale)?;
    let problems = catalog_problems(&catalogs, &config.default_locale);
    if !problems.is_empty() {
        return Err(Error::Build(format!(
            "the catalogs in {} disagree:\n  {}",
            path::join(&[root, &config.directory]),
            problems.join("\n  ")
        )));
    }
    let prelude = prelude_of(&catalogs, root, config);
    Ok(ReadI18n { catalogs, prelude })
}

/// The localized descriptor and its bundle files, under the host project.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppliedI18n {
    /// `plugin.xml`, localized.
    pub plugin_xml: String,
    /// The bundle files, relative to the host project.
    pub files: Vec<TextFile>,
}

/// Localizes `plugin.xml` and places the bundle files in the host project's resources.
pub fn apply_i18n(
    plugin_xml: &str,
    catalogs: &Catalogs,
    config: &I18nConfig,
) -> Result<AppliedI18n> {
    let localized = localize_plugin_xml(LocalizeOptions {
        xml: plugin_xml,
        catalogs,
        default_locale: &config.default_locale,
        bundle: &config.bundle,
    })?;
    let files = localized
        .files
        .into_iter()
        .map(|file| TextFile {
            to: format!("{}/{}", HostPlace::Resources.path(), file.to),
            text: file.text,
        })
        .collect();
    Ok(AppliedI18n {
        plugin_xml: localized.xml,
        files,
    })
}

/// The entry module with the prelude ahead of it.
pub fn with_prelude(prelude: Option<&str>, source: &str) -> String {
    match prelude {
        Some(prelude) => format!("{prelude}\n{source}"),
        None => source.to_owned(),
    }
}
