//! What the TypeScript gets from JavaScript itself and Node, rebuilt so the ports answer alike:
//! `localeCompare`, `path`, regular expression classes, `String.prototype.replace`, and how values
//! turn into text (`String(value)`, `${number}`, `JSON.stringify`).

pub(crate) mod collate;
pub(crate) mod path;
pub(crate) mod text;
pub(crate) mod value;
