//! The metadata model (`model.json`, which `tooling/metadata` writes from an
//! IDE's descriptors and class files), with every signature read once.

use std::collections::HashMap;

use rayon::prelude::*;
use serde::Deserialize;

use crate::extensions::jvm::declared::KotlinMember;
use crate::extensions::jvm::signature::{
    parse_class_signature, parse_method_signature, ClassSignature, Interner, MethodSignature,
    ParseError,
};

/// `@ApiStatus` and deprecation, as the class files carry them.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum ApiStatus {
    Internal,
    Experimental,
    OverrideOnly,
    NonExtendable,
    Obsolete,
    ScheduledForRemoval,
    Deprecated,
}

/// What an extension of a point must be: XML attributes of a bean, or a class of a base type.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum PointKind {
    Bean,
    Interface,
    AbstractClass,
    Class,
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

/// What a bean's value is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum AttributeType {
    String,
    Boolean,
    Int,
    Number,
    Enum,
    Class,
    Other,
}

/// One attribute or child tag of a bean extension point.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct BeanAttribute {
    pub(crate) name: String,
    #[serde(rename = "type")]
    pub(crate) kind: AttributeType,
    pub(crate) is_required: bool,
    pub(crate) enum_values: Option<Vec<String>>,
    /// The type the class named here must have, from `<with implements>`.
    pub(crate) implements: Option<String>,
}

/// One extension point.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ExtensionPoint {
    pub(crate) name: String,
    pub(crate) is_dynamic: bool,
    pub(crate) declaring_plugin: String,
    pub(crate) kind: PointKind,
    pub(crate) base_type: Option<String>,
    pub(crate) attributes: Vec<BeanAttribute>,
    pub(crate) api_status: Vec<ApiStatus>,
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

/// `model.json`: everything read from one IDE build.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Model {
    pub(crate) build: String,
    pub(crate) extension_points: Vec<ExtensionPoint>,
    pub(crate) types: Vec<ModelType>,
    #[serde(default)]
    pub(crate) classes: HashMap<String, ClassFacts>,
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

/// The model with its lookups and every signature read once, names interned.
#[derive(Debug)]
pub(crate) struct IndexedModel {
    pub(crate) model: Model,
    types: HashMap<String, TypeEntry>,
    first_point: HashMap<String, usize>,
    signatures: Vec<TypeSignatures>,
    /// The first class signature that could not be read, which fails every surface as the TypeScript one did.
    pub(crate) malformed: Option<ParseError>,
}

/// Where the types of one name are.
#[derive(Debug)]
struct TypeEntry {
    /// The first type of the name (what `find` gives).
    first: usize,
    /// The last type of the name (what a `Map` built from the list gives).
    last: usize,
    /// How many type arguments the last one takes.
    arity: usize,
}

/// The signatures of one type, read.
#[derive(Debug)]
struct TypeSignatures {
    class: Option<Result<ClassSignature, ParseError>>,
    members: Vec<Result<MethodSignature, ParseError>>,
}

impl TypeSignatures {
    fn read(model_type: &ModelType, names: &mut Interner) -> Self {
        let class = model_type
            .signature
            .as_deref()
            .map(|text| parse_class_signature(text, names));
        let members = model_type
            .members
            .iter()
            .map(|member| {
                let text = member
                    .signature
                    .as_deref()
                    .unwrap_or(&member.jvm_descriptor);
                parse_method_signature(text, names)
            })
            .collect();
        Self { class, members }
    }
}

// Reading signatures is most of indexing a real model, so each thread reads a run of types with
// its own interner; a name is then stored at most once per thread.
fn read_signatures(types: &[ModelType]) -> Vec<TypeSignatures> {
    let run = types.len().div_ceil(rayon::current_num_threads()).max(1);
    types
        .par_chunks(run)
        .flat_map_iter(|chunk| {
            let mut names = Interner::default();
            chunk
                .iter()
                .map(move |model_type| TypeSignatures::read(model_type, &mut names))
        })
        .collect()
}

impl IndexedModel {
    /// Indexes a model and reads its signatures.
    pub(crate) fn new(model: Model) -> Self {
        let signatures = read_signatures(&model.types);
        let mut types: HashMap<String, TypeEntry> = HashMap::with_capacity(model.types.len());
        let mut malformed = None;
        for (i_type, (model_type, read)) in model.types.iter().zip(&signatures).enumerate() {
            let arity = match &read.class {
                Some(Ok(signature)) => signature.formals.len(),
                Some(Err(error)) => {
                    malformed.get_or_insert_with(|| error.clone());
                    0
                }
                None => 0,
            };
            types
                .entry(model_type.name.clone())
                .and_modify(|entry| {
                    entry.last = i_type;
                    entry.arity = arity;
                })
                .or_insert(TypeEntry {
                    first: i_type,
                    last: i_type,
                    arity,
                });
        }
        let mut first_point = HashMap::with_capacity(model.extension_points.len());
        for (i_point, point) in model.extension_points.iter().enumerate() {
            first_point.entry(point.name.clone()).or_insert(i_point);
        }
        Self {
            model,
            types,
            first_point,
            signatures,
            malformed,
        }
    }

    /// The first type of the name, as `model.types.find` gives it.
    pub(crate) fn find_type(&self, name: &str) -> Option<&ModelType> {
        self.types
            .get(name)
            .and_then(|entry| self.model.types.get(entry.first))
    }

    /// The last type of the name with its position, as a map of the types gives it.
    pub(crate) fn mapped_type(&self, name: &str) -> Option<usize> {
        self.types.get(name).map(|entry| entry.last)
    }

    /// The type at a position.
    pub(crate) fn type_at(&self, position: usize) -> Option<&ModelType> {
        self.model.types.get(position)
    }

    /// The first point of the name.
    pub(crate) fn find_point(&self, name: &str) -> Option<&ExtensionPoint> {
        self.first_point
            .get(name)
            .and_then(|position| self.model.extension_points.get(*position))
    }

    /// The class signature of the type at a position, when it has one.
    pub(crate) fn class_signature(
        &self,
        position: usize,
    ) -> Option<&Result<ClassSignature, ParseError>> {
        self.signatures
            .get(position)
            .and_then(|read| read.class.as_ref())
    }

    /// The signature of a member of the type at a position.
    pub(crate) fn member_signature(
        &self,
        position: usize,
        member: usize,
    ) -> Option<&Result<MethodSignature, ParseError>> {
        self.signatures
            .get(position)
            .and_then(|read| read.members.get(member))
    }

    /// What the model says of a class by its binary name.
    pub(crate) fn facts(&self, name: &str) -> Option<&ClassFacts> {
        self.model.classes.get(name)
    }

    /// How many type arguments a class takes: a described class by its signature, any other by what is said of it.
    pub(crate) fn arity(&self, name: &str) -> usize {
        self.types.get(name).map_or_else(
            || self.facts(name).map_or(0, |facts| facts.arity),
            |entry| entry.arity,
        )
    }
}
