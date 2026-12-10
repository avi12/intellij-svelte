//! The metadata model of an IDE build (`model.json`, which `tooling/metadata` writes from the
//! IDE's descriptors and class files): its types, the cache it is kept in, the merge of several
//! IDEs' models, and the census of one.

mod cache;
mod census;
mod entry;
mod merge;
mod model;

pub(crate) use cache::read_model;
pub use cache::{ide_build, Dump, ModelCache};
pub use census::render_census;
pub use entry::{cached_model_path_json, ide_build_json, model_census_json, model_dump_json};
pub use merge::merge_models;
pub use model::{
    ApiStatus, AttributeType, AttributeVia, BeanAttribute, ExtensionPoint, Model, PointKind,
    PLATFORM_PLUGIN,
};
pub(crate) use model::{Area, ClassFacts, ModelMember, ModelType, TypeKind};
