//! The shape of `model.json`. `src/metadata/model.ts` types the same file for the TypeScript that
//! reads it.

use std::collections::HashMap;

use serde::Deserialize;

use crate::extensions::jvm::declared::KotlinMember;

/// The id of the plugin the platform itself is, which owns the extension points under
/// `com.intellij`.
pub const PLATFORM_PLUGIN: &str = "com.intellij";

/// `@ApiStatus` and deprecation, as the class files carry them.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ApiStatus {
    /// `@ApiStatus.Internal`.
    Internal,
    /// `@ApiStatus.Experimental`.
    Experimental,
    /// `@ApiStatus.OverrideOnly`.
    OverrideOnly,
    /// `@ApiStatus.NonExtendable`.
    NonExtendable,
    /// `@ApiStatus.Obsolete`.
    Obsolete,
    /// `@ApiStatus.ScheduledForRemoval`.
    ScheduledForRemoval,
    /// `@Deprecated`.
    Deprecated,
}

impl ApiStatus {
    /// The word the model writes.
    pub const fn word(self) -> &'static str {
        match self {
            Self::Internal => "internal",
            Self::Experimental => "experimental",
            Self::OverrideOnly => "overrideOnly",
            Self::NonExtendable => "nonExtendable",
            Self::Obsolete => "obsolete",
            Self::ScheduledForRemoval => "scheduledForRemoval",
            Self::Deprecated => "deprecated",
        }
    }
}

/// Where an extension point or a listener lives.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum Area {
    Application,
    Project,
    Module,
    #[default]
    Unknown,
}

/// What an extension of a point must be: XML attributes of a bean, or a class of a base type.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum PointKind {
    /// XML attributes of a bean.
    Bean,
    /// A class that implements an interface.
    Interface,
    /// A class that extends an abstract class.
    AbstractClass,
    /// A class that extends a concrete class.
    Class,
    /// The base type is not in the IDE.
    Unknown,
}

/// What a type of the model is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum TypeKind {
    Interface,
    AbstractClass,
    Class,
    Enum,
    Annotation,
}

/// How a bean reads one of its values from XML.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum AttributeVia {
    /// An XML attribute.
    Attribute,
    /// A child tag.
    Tag,
    /// Anything else.
    #[default]
    Other,
}

/// What a bean's value is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum AttributeType {
    /// Text.
    String,
    /// `true` or `false`.
    Boolean,
    /// A whole number.
    Int,
    /// Any number.
    Number,
    /// A constant of a Java enum.
    Enum,
    /// A class the plugin must provide.
    Class,
    /// A collection or a nested bean.
    Other,
}

/// One attribute or child tag of a bean extension point.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BeanAttribute {
    /// The name XML gives it.
    pub name: String,
    /// How the bean reads it.
    #[serde(default)]
    pub via: AttributeVia,
    /// What its value is.
    #[serde(rename = "type")]
    pub kind: AttributeType,
    /// The Java type of the field.
    pub java_type: Option<String>,
    /// Every extension must give it.
    pub is_required: bool,
    /// The constants of an enum.
    pub enum_values: Option<Vec<String>>,
    /// The type the class named here must have, from `<with implements>`.
    pub implements: Option<String>,
}

/// One extension point.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtensionPoint {
    /// The qualified name, as an extension is registered under it.
    pub name: String,
    /// Where it lives.
    #[serde(default)]
    pub(crate) area: Area,
    /// Whether a plugin that registers it loads without a restart.
    pub is_dynamic: bool,
    /// The id of the plugin that declares it.
    pub declaring_plugin: String,
    /// What an extension must be.
    pub kind: PointKind,
    /// The class that reads the XML of a bean.
    pub bean_class: Option<String>,
    /// The class an extension extends or implements.
    pub base_type: Option<String>,
    /// The attributes and child tags of a bean.
    pub attributes: Vec<BeanAttribute>,
    /// What the class files say of it.
    pub api_status: Vec<ApiStatus>,
    /// How many extensions the IDE itself registers.
    #[serde(default)]
    pub uses: u64,
    /// The product that alone has it, in a model merged from several IDEs.
    pub only_in: Option<String>,
}

impl ExtensionPoint {
    /// Whether this is a bean no extension passes a class to: everything it needs is said in XML.
    pub fn is_pure_bean(&self) -> bool {
        let takes_class = self
            .attributes
            .iter()
            .any(|attribute| attribute.kind == AttributeType::Class);
        self.kind == PointKind::Bean && !takes_class
    }
}

/// One message bus topic, by the listener interface a descriptor's `<listener topic>` names.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ListenerTopic {
    pub(crate) listener_interface: String,
    /// The class that holds the `Topic` constant, and the constant's name, when one was found.
    pub(crate) topic_class: Option<String>,
    pub(crate) topic_field: Option<String>,
    pub(crate) area: Area,
    #[serde(default)]
    pub(crate) uses: u64,
}

/// One parameter of a member.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct MemberParameter {
    pub(crate) name: Option<String>,
    pub(crate) is_nullable: Option<bool>,
    /// The type arguments a type annotation marks nullable, by position.
    #[serde(default)]
    pub(crate) nullable_arguments: Vec<usize>,
}

/// One member of a type.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ModelMember {
    pub(crate) name: String,
    pub(crate) jvm_descriptor: String,
    pub(crate) signature: Option<String>,
    pub(crate) parameters: Vec<MemberParameter>,
    pub(crate) is_return_nullable: Option<bool>,
    pub(crate) is_static: bool,
    pub(crate) is_abstract: bool,
    pub(crate) is_final: Option<bool>,
    pub(crate) kotlin: Option<KotlinMember>,
    pub(crate) is_suspend: bool,
    pub(crate) api_status: Vec<ApiStatus>,
}

impl ModelMember {
    /// Whether the model marks the parameter at the index nullable.
    pub(crate) fn is_parameter_nullable(&self, index: usize) -> bool {
        self.parameters
            .get(index)
            .and_then(|parameter| parameter.is_nullable)
            == Some(true)
    }
}

/// One type of the model.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ModelType {
    pub(crate) name: String,
    pub(crate) kind: TypeKind,
    pub(crate) super_types: Vec<String>,
    pub(crate) api_status: Vec<ApiStatus>,
    pub(crate) signature: Option<String>,
    pub(crate) members: Vec<ModelMember>,
}

/// What a generated class must know about a class its signatures name.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ClassFacts {
    pub(crate) arity: usize,
    #[serde(default)]
    pub(crate) is_internal: bool,
    #[serde(default)]
    pub(crate) is_final: bool,
    #[serde(default)]
    pub(crate) permitted: Vec<String>,
    pub(crate) value: Option<ValueClass>,
}

/// A Kotlin value class: its wrapped property when public, and whether a plugin may construct it.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ValueClass {
    pub(crate) property: Option<String>,
    pub(crate) is_constructible: bool,
}

/// `model.json`: everything read from one IDE build, or the merge of several.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Model {
    /// The version of the shape; the cache reads only the versions it knows.
    #[serde(default)]
    pub(crate) schema_version: u32,
    /// The build number, as `build.txt` has it; merged builds are joined by `+`.
    pub build: String,
    /// How many steps from a base type or bean class the types go.
    #[serde(default)]
    pub(crate) depth: u32,
    /// Every extension point.
    pub extension_points: Vec<ExtensionPoint>,
    /// The message bus topics.
    #[serde(default)]
    pub(crate) listener_topics: Vec<ListenerTopic>,
    /// The types the extension points reach.
    pub(crate) types: Vec<ModelType>,
    /// By binary name, the classes signatures name that are generic, `internal`, sealed or value
    /// classes.
    #[serde(default)]
    pub(crate) classes: HashMap<String, ClassFacts>,
}
