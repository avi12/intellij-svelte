//! The metadata model with the lookups extension planning needs, every signature read once.

use std::collections::HashMap;

use rayon::prelude::*;

use crate::extensions::jvm::signature::{
    parse_class_signature, parse_method_signature, ClassSignature, Interner, MethodSignature,
    ParseError,
};
use crate::metadata::{ClassFacts, ExtensionPoint, Model, ModelType};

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
