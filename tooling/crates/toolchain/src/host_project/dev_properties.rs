//! Where the host of a development run finds the host project's resources, and the folder `dev`
//! talks to it through.

use indexmap::IndexMap;
use serde::Deserialize;

use crate::i18n::JsMap;
use crate::javascript::path::join;
use crate::manifest::HostPlace;

/// The folder through which `dev` tells the host to apply changed files.
const HOTSWAP_FOLDER: &str = ".intellijPlatform/hotswap";

/// The host project and the names of its properties, as `host-contract.ts` has them.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct DevelopmentNames {
    /// The host project.
    pub host_directory: String,
    /// The property that names the resources folder.
    pub resources_property: String,
    /// The property that names the hot swap folder.
    pub hotswap_property: String,
    /// The property that names the list of the plugin's own jars.
    pub user_classpath_property: String,
    /// That list, relative to the host project.
    pub user_classpath_file: String,
}

/// The properties of a development run by name.
pub fn development_properties(names: &DevelopmentNames) -> JsMap<String> {
    let properties: IndexMap<String, String> = [
        (&names.resources_property, HostPlace::Resources.path()),
        (&names.hotswap_property, HOTSWAP_FOLDER),
        (&names.user_classpath_property, &names.user_classpath_file),
    ]
    .into_iter()
    .map(|(name, folder)| (name.clone(), join(&[&names.host_directory, folder])))
    .collect();
    JsMap::new(properties)
}
