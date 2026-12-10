//! The host project of a plugin: the Kotlin host the package ships, copied and made this plugin's
//! own. `src/toolchain/host-project.ts` calls it; what the config declares is written in between
//! [`write_host_project`] and [`namespace_host`].

mod dev_properties;
mod files;
mod namespace;
mod properties;
mod protocol;
mod template;
mod write;

use serde::Deserialize;

pub use dev_properties::{development_properties, DevelopmentNames};
pub use namespace::{namespace_host, Namespace};
pub use properties::render_host_properties;
pub use protocol::assert_protocol_pair;
pub(crate) use template::SKIPPED_FOLDERS;
pub use template::{copy_host_template, TemplateCopy};
pub use write::{write_host_project, HostContract, HostFile, HostProject};

use crate::error::{from_json, to_json, Result};

/// `writeHostProject(project)`: everything but what the config declares and the plugin's package.
pub fn write_host_project_json(input: &str) -> Result<String> {
    write_host_project(&from_json(input)?)?;
    to_json(&())
}

/// The input of [`namespace_host_json`].
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct NamespaceInput {
    host_directory: String,
    plugin_id: String,
    host_package: String,
    user_code_folder: String,
}

/// `namespaceHost({ hostDirectory, pluginId, hostPackage, userCodeFolder })`.
pub fn namespace_host_json(input: &str) -> Result<String> {
    let NamespaceInput {
        host_directory,
        plugin_id,
        host_package,
        user_code_folder,
    } = from_json(input)?;
    let namespace = Namespace::new(&host_package, &plugin_id);
    namespace_host(host_directory.as_ref(), &namespace, &user_code_folder)?;
    to_json(&())
}

/// The input of [`copy_host_template_json`].
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct CopyInput {
    template: String,
    host_directory: String,
    is_build_only: bool,
}

/// `copyHostTemplate({ template, hostDirectory, isBuildOnly })`.
pub fn copy_host_template_json(input: &str) -> Result<String> {
    let CopyInput {
        template,
        host_directory,
        is_build_only,
    } = from_json(input)?;
    copy_host_template(&TemplateCopy {
        template: template.as_ref(),
        host_directory: host_directory.as_ref(),
        is_build_only,
        namespace: None,
    })?;
    to_json(&())
}

/// `developmentProperties({ hostDirectory, ...names })` → the properties by name.
pub fn development_properties_json(input: &str) -> Result<String> {
    to_json(&development_properties(&from_json(input)?))
}
