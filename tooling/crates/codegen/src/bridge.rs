//! The typed bridge's generated modules, from the metadata model, laid out by the repository's
//! formatter.

use std::path::Path;

use indexmap::IndexMap;

use crate::error::Result;
use crate::format;
use crate::ide;

pub(crate) const OUTPUT_FOLDER: &str = "src/bridge/generated";
const BARREL: &str = "src/bridge/generated/index.ts";

pub(crate) fn tree(root: &Path, ide_home: Option<&str>) -> Result<IndexMap<String, String>> {
    let model = ide::current_model(root, ide_home, BARREL)?;
    let bridge = toolchain::bridge::package_bridge(&model)?;
    format::formatted(root, bridge.files)
}
