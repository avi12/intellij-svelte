//! What the TypeScript gets from JavaScript itself and Node, rebuilt so the ports answer alike:
//! `localeCompare`, `path`, regular expression classes and `String.prototype.replace`.

pub(crate) mod collate;
pub(crate) mod path;
pub(crate) mod text;
