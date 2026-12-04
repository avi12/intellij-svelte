//! The metadata model (`model.json`, which `tools/metadata` writes from an
//! IDE's descriptors and class files), with every signature read once.

use std::collections::HashMap;

use serde::Deserialize;

use super::jvm::signature::{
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
    pub(crate) is_kotlin_property: Option<bool>,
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
}

/// Java library classes the model does not carry that are generic.
fn library_arity(name: &str) -> usize {
    match name {
        "java.lang.Class"
        | "java.lang.Enum"
        | "java.util.Comparator"
        | "java.util.function.Consumer"
        | "java.util.function.Supplier"
        | "java.util.function.Predicate" => 1,
        "java.util.function.Function" => 2,
        _ => 0,
    }
}

/// The model with its lookups and every signature read once, names interned.
#[derive(Debug)]
pub(crate) struct IndexedModel {
    pub(crate) model: Model,
    /// The first type of each name (what `find` gives).
    first_type: HashMap<String, usize>,
    /// The last type of each name (what a `Map` built from the list gives).
    last_type: HashMap<String, usize>,
    first_point: HashMap<String, usize>,
    class_signatures: Vec<Option<Result<ClassSignature, ParseError>>>,
    member_signatures: Vec<Vec<Result<MethodSignature, ParseError>>>,
    /// The first class signature that could not be read, which fails every surface as the TypeScript one did.
    pub(crate) malformed: Option<ParseError>,
    arities: HashMap<String, usize>,
}

impl IndexedModel {
    /// Indexes a model and reads its signatures.
    pub(crate) fn new(model: Model) -> Self {
        let mut names = Interner::default();
        let mut first_type = HashMap::with_capacity(model.types.len());
        let mut last_type = HashMap::with_capacity(model.types.len());
        let mut class_signatures = Vec::with_capacity(model.types.len());
        let mut member_signatures = Vec::with_capacity(model.types.len());
        let mut arities = HashMap::with_capacity(model.types.len());
        let mut malformed = None;
        for (position, model_type) in model.types.iter().enumerate() {
            first_type
                .entry(model_type.name.clone())
                .or_insert(position);
            last_type.insert(model_type.name.clone(), position);
            let class = model_type
                .signature
                .as_deref()
                .map(|text| parse_class_signature(text, &mut names));
            let arity = match &class {
                Some(Ok(signature)) => signature.formals.len(),
                Some(Err(error)) => {
                    malformed.get_or_insert_with(|| error.clone());
                    0
                }
                None => 0,
            };
            arities.insert(model_type.name.clone(), arity);
            class_signatures.push(class);
            member_signatures.push(
                model_type
                    .members
                    .iter()
                    .map(|member| {
                        let text = member
                            .signature
                            .as_deref()
                            .unwrap_or(&member.jvm_descriptor);
                        parse_method_signature(text, &mut names)
                    })
                    .collect(),
            );
        }
        let mut first_point = HashMap::with_capacity(model.extension_points.len());
        for (position, point) in model.extension_points.iter().enumerate() {
            first_point.entry(point.name.clone()).or_insert(position);
        }
        Self {
            model,
            first_type,
            last_type,
            first_point,
            class_signatures,
            member_signatures,
            malformed,
            arities,
        }
    }

    /// The first type of the name, as `model.types.find` gives it.
    pub(crate) fn find_type(&self, name: &str) -> Option<&ModelType> {
        self.first_type
            .get(name)
            .and_then(|position| self.model.types.get(*position))
    }

    /// The last type of the name with its position, as a map of the types gives it.
    pub(crate) fn mapped_type(&self, name: &str) -> Option<usize> {
        self.last_type.get(name).copied()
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
        self.class_signatures.get(position).and_then(Option::as_ref)
    }

    /// The signature of a member of the type at a position.
    pub(crate) fn member_signature(
        &self,
        position: usize,
        member: usize,
    ) -> Option<&Result<MethodSignature, ParseError>> {
        self.member_signatures
            .get(position)
            .and_then(|members| members.get(member))
    }

    /// How many type arguments a class takes: the model's classes by their signature, a few Java library classes by
    /// table, else none.
    pub(crate) fn arity(&self, name: &str) -> usize {
        self.arities
            .get(name)
            .copied()
            .unwrap_or_else(|| library_arity(name))
    }
}
