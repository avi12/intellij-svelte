//! `declarative` in the config: what the plugin says in `plugin.xml` beside its identity and its
//! entrypoints, in the shape zod gives it once parsed (keys in schema order, defaults filled in).

use indexmap::IndexMap;
use serde::{Deserialize, Serialize};
use serde_json::Value;

/// One extension of a bean point: its attributes by name.
pub type Extension = IndexMap<String, Value>;

/// Extensions of the points that need no class, by the point's qualified name.
pub type Extensions = IndexMap<String, Vec<Extension>>;

/// The operating systems an extension or a listener can be limited to.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ExtensionOs {
    /// `freebsd`.
    Freebsd,
    /// `linux`.
    Linux,
    /// `mac`.
    Mac,
    /// `unix`.
    Unix,
    /// `windows`.
    Windows,
}

impl ExtensionOs {
    /// The attribute's value.
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Freebsd => "freebsd",
            Self::Linux => "linux",
            Self::Mac => "mac",
            Self::Unix => "unix",
            Self::Windows => "windows",
        }
    }
}

/// Where the extensions of a plugin's own extension point live.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum ExtensionPointArea {
    /// One set of extensions for the whole IDE.
    #[serde(rename = "IDEA_APPLICATION")]
    Application,
    /// A set of extensions per open project.
    #[serde(rename = "IDEA_PROJECT")]
    Project,
}

impl ExtensionPointArea {
    /// The attribute's value.
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Application => "IDEA_APPLICATION",
            Self::Project => "IDEA_PROJECT",
        }
    }
}

/// A dependency on another plugin or module.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", from = "DependencyInput")]
pub struct Dependency {
    /// The id of the plugin or module.
    pub plugin: String,
    /// The Marketplace version to compile against.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub version: Option<String>,
    /// The plugin still loads where the dependency is absent.
    pub is_optional: bool,
    /// Extensions registered only where the dependency is present.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub extensions: Option<Extensions>,
    /// A descriptor of the plugin's own for an optional dependency, a file name in `META-INF`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub config_file: Option<String>,
}

/// A dependency as written: its id alone, or an object.
#[derive(Deserialize)]
#[serde(untagged)]
enum DependencyInput {
    /// A required dependency that needs nothing said but its id.
    Plain(String),
    /// A dependency with more to say.
    Full(DependencyFields),
}

/// The fields of a dependency written as an object.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct DependencyFields {
    plugin: String,
    version: Option<String>,
    #[serde(default)]
    is_optional: bool,
    extensions: Option<Extensions>,
    config_file: Option<String>,
}

impl From<DependencyInput> for Dependency {
    fn from(input: DependencyInput) -> Self {
        match input {
            DependencyInput::Plain(plugin) => Self {
                plugin,
                version: None,
                is_optional: false,
                extensions: None,
                config_file: None,
            },
            DependencyInput::Full(fields) => Self {
                plugin: fields.plugin,
                version: fields.version,
                is_optional: fields.is_optional,
                extensions: fields.extensions,
                config_file: fields.config_file,
            },
        }
    }
}

/// A listener of a message bus topic.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Listener {
    /// The listener interface, which names the topic.
    pub topic: String,
    /// The class that implements it.
    pub class: String,
    /// The operating system it is limited to.
    #[serde(skip_serializing_if = "Option::is_none")]
    #[serde(rename = "os")]
    pub operating_system: Option<ExtensionOs>,
    /// Whether it is active in tests.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub active_in_test_mode: Option<bool>,
    /// Whether it is active without a UI.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub active_in_headless_mode: Option<bool>,
}

/// The type the class named by an attribute or a tag of an extension must have.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct WithClause {
    /// The attribute that names the class.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub attribute: Option<String>,
    /// The tag that names the class.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tag: Option<String>,
    /// The type it must have.
    pub implements: String,
}

/// An extension point the plugin declares for others to extend.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ExtensionPoint {
    /// The short name; extensions register under `<plugin id>.<name>`.
    pub name: String,
    /// The interface or class an extension implements.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub interface: Option<String>,
    /// The bean class that reads an extension's attributes.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bean_class: Option<String>,
    /// Extensions can come and go without a restart.
    #[serde(default = "always")]
    pub is_dynamic: bool,
    /// Where its extensions live.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub area: Option<ExtensionPointArea>,
    /// The types the classes its extensions name must have.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub with: Option<Vec<WithClause>>,
}

/// The default of `isDynamic`.
const fn always() -> bool {
    true
}

/// What a paid or freemium plugin tells the Marketplace.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ProductDescriptor {
    /// The product code.
    pub code: String,
    /// `YYYYMMDD`.
    pub release_date: String,
    /// The major version as a number string.
    pub release_version: String,
    /// Freemium: the plugin works without a licence.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_optional: Option<bool>,
    /// An early access version.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_eap: Option<bool>,
}

/// `declarative` in the config.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Declarative {
    /// Extensions of the points that need no class.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub extensions: Option<Extensions>,
    /// Dependencies with more to say than an id, or just ids.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub depends: Option<Vec<Dependency>>,
    /// Ids of plugins this one cannot be loaded with.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub incompatible_with: Option<Vec<String>>,
    /// The message bundle of the plugin, as a resource name.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub resource_bundle: Option<String>,
    /// What changed in this version, as HTML.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub change_notes: Option<String>,
    /// A link to the plugin's page.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub url: Option<String>,
    /// The plugin cannot load or unload without a restart.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_restart_required: Option<bool>,
    /// What a paid or freemium plugin tells the Marketplace.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub product_descriptor: Option<ProductDescriptor>,
    /// Listeners of application topics.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub application_listeners: Option<Vec<Listener>>,
    /// Listeners of project topics.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub project_listeners: Option<Vec<Listener>>,
    /// Extension points this plugin declares for others to extend.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub extension_points: Option<Vec<ExtensionPoint>>,
}

/// A resource: a path relative to the project, or where it comes from and goes.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(untagged, deny_unknown_fields)]
pub enum Resource {
    /// A file or folder that keeps its path.
    Same(String),
    /// A file or folder and where it goes.
    Moved {
        /// A file or a folder, relative to the project.
        from: String,
        /// Where it goes in the plugin's resources; left out, the same path as `from`.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        to: Option<String>,
    },
}
