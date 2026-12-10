//! The typings of the typed bridge, from a metadata model: one module per class, so importing one
//! class bundles only it and the types it names, and an `index.ts` that re-exports them all under
//! their simple names. `gen:bridge` writes the checked-in ones, and a plugin's build the ones of its
//! own classes.

mod class_file;
mod curated;
mod members;
mod project;
mod select;
mod style;
#[cfg(test)]
mod tests;
mod ts_type;
mod write;

pub use project::{package_bridge, Bridge};
pub use write::write_bridge_typings_json;
