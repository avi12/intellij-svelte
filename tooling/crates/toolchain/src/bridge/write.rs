//! The typings of a plugin's own classes, written into its build folder.

use std::collections::{BTreeSet, HashSet};
use std::fs;
use std::path::{Path, PathBuf};

use indexmap::IndexMap;
use rayon::prelude::*;
use serde::Deserialize;

use crate::bridge::curated::CURATED;
use crate::bridge::project::{generate, Request};
use crate::bridge::select::{select_classes, Selection};
use crate::bridge::style::ImportStyle;
use crate::error::{from_json, to_json, Error, Result};
use crate::metadata::{read_model, Model};

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct WriteRequest {
    /// The IDE's `model.json`.
    model_file: PathBuf,
    /// The dump of the plugin's own Java code, whose types join the IDE's.
    user_model_file: Option<PathBuf>,
    /// The classes to type; without them, every class of the plugin's own code.
    classes: Option<Vec<String>>,
    /// Where the typings go; the folder is replaced.
    folder: PathBuf,
    is_overload_pinned: bool,
}

fn failed(path: &Path) -> impl FnOnce(std::io::Error) -> Error + '_ {
    move |error| Error::Build(format!("cannot write {}: {error}", path.display()))
}

fn require_known(model: &Model, classes: &[String]) -> Result<()> {
    let known: HashSet<&str> = model
        .types
        .iter()
        .map(|found| found.name.as_str())
        .collect();
    let missing: Vec<&str> = classes
        .iter()
        .map(String::as_str)
        .filter(|name| !known.contains(name))
        .collect();
    if missing.is_empty() {
        return Ok(());
    }
    Err(Error::Build(format!(
        "bridge.classes names {}, which the metadata model of {} does not have: it holds the \
         classes the IDE's extension points reach. Call the others with bridge.call and write the \
         type of what they answer yourself",
        missing.join(", "),
        model.build
    )))
}

/// Replaces the folder with the modules.
fn write_files(folder: &Path, files: &IndexMap<String, String>) -> Result<()> {
    if folder.exists() {
        fs::remove_dir_all(folder).map_err(failed(folder))?;
    }
    // Each folder once, before the files are written side by side
    let folders: BTreeSet<PathBuf> = files
        .keys()
        .filter_map(|path| folder.join(path).parent().map(Path::to_path_buf))
        .collect();
    for needed in &folders {
        fs::create_dir_all(needed).map_err(failed(needed))?;
    }
    files.par_iter().try_for_each(|(path, text)| {
        let file = folder.join(path);
        fs::write(&file, text).map_err(failed(&file))
    })
}

fn write_typings(request: WriteRequest) -> Result<usize> {
    let (model, user) = rayon::join(
        || read_model(&request.model_file),
        || {
            request
                .user_model_file
                .as_deref()
                .map(read_model)
                .transpose()
        },
    );
    let mut model = model?;
    let classes = if let Some(user) = user? {
        let own = user.types.iter().map(|found| found.name.clone()).collect();
        model.types.extend(user.types);
        request.classes.unwrap_or(own)
    } else {
        let named = request.classes.unwrap_or_default();
        require_known(&model, &named)?;
        named
    };
    let names: Vec<&str> = classes.iter().map(String::as_str).collect();
    let selection = Selection {
        packages: &[],
        classes: &names,
    };
    let covered = select_classes(&model, selection);
    let mut external = select_classes(&model, CURATED);
    external.retain(|name, _| !covered.contains_key(name));
    let bridge = generate(&Request {
        model: &model,
        covered: &covered,
        external: &external,
        style: ImportStyle::Project,
        is_overload_pinned: request.is_overload_pinned,
    })?;
    write_files(&request.folder, &bridge.files)?;
    Ok(bridge.files.len())
}

/// `{ modelFile, userModelFile?, classes?, folder, isOverloadPinned }` to how many modules were
/// written.
pub fn write_bridge_typings_json(input: &str) -> Result<String> {
    to_json(&write_typings(from_json(input)?)?)
}
