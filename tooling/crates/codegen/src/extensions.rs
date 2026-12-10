//! The typed extension points, from the metadata model.

use std::path::Path;

use toolchain::extensions::ExtensionModel;

use crate::error::Result;
use crate::ide;
use crate::output::Output;

const OUTPUT_FILE: &str = "src/extensions/generated/extension-points.ts";

pub(crate) fn output(root: &Path, ides: &[String]) -> Result<Output> {
    let model = ide::generation_model(root, ides, OUTPUT_FILE)?;
    Ok(Output {
        path: OUTPUT_FILE,
        text: ExtensionModel::new(model).render_typings(),
    })
}
