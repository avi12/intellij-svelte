//! Which of the watched trees an edit belongs to, and so what it can affect.

use std::collections::BTreeSet;
use std::path::{Path, PathBuf};

use tool_folders::TOOL_FOLDERS;

use crate::host::changes::Edits;
use crate::report::{Report, RestartInput};
use crate::watch::content::Change;
use crate::watch::Tree;

/// Folders of a project that hold no source of the plugin, besides the tools' own.
const NOT_WATCHED: [&str; 3] = [".idea", "dist", "build"];
/// The host's tests are not part of the plugin, so editing one builds nothing.
const HOST_NOT_WATCHED: [&str; 1] = ["test"];
/// What the framework's build does not take.
const FRAMEWORK_NOT_WATCHED: [&str; 1] = ["fixtures"];
const TEST_SUFFIX: &str = ".test.ts";

/// A watched tree, which never counts the tools' folders, nor those in `ignored`.
fn tree(path: &Path, ignored: &[&str]) -> Tree {
    Tree {
        path: path.to_path_buf(),
        ignored: TOOL_FOLDERS
            .iter()
            .chain(ignored)
            .map(ToString::to_string)
            .collect(),
    }
}

pub(super) struct Trees {
    pub(super) all: Vec<Tree>,
    plugin: Vec<Tree>,
    host: Tree,
    framework: Option<Tree>,
    native: Vec<Tree>,
    restart: Vec<(Tree, RestartInput)>,
}

impl Trees {
    pub(super) fn from_report(report: &Report) -> Self {
        let mut root = tree(&report.sources.root, &NOT_WATCHED);
        let out = report.out_directory.file_name();
        root.ignored
            .extend(out.map(|name| name.to_string_lossy().into_owned()));
        let plugin: Vec<Tree> = std::iter::once(root)
            .chain(
                report
                    .watch_folders
                    .iter()
                    .map(|folder| tree(folder, &NOT_WATCHED)),
            )
            .collect();
        let host = tree(&report.framework.host_sources, &HOST_NOT_WATCHED);
        let is_linked = report.framework.build_script.is_some();
        let framework = report
            .framework
            .sources
            .as_deref()
            .filter(|_| is_linked)
            .map(|sources| tree(sources, &FRAMEWORK_NOT_WATCHED));
        let native: Vec<Tree> = report
            .framework
            .native_sources
            .iter()
            .map(|source| tree(source, &[]))
            .collect();
        let restart: Vec<(Tree, RestartInput)> = report
            .restart_inputs
            .iter()
            .map(|input| (tree(&input.path, &[]), input.clone()))
            .collect();
        let all = plugin
            .iter()
            .chain(std::iter::once(&host))
            .chain(&framework)
            .chain(&native)
            .chain(restart.iter().map(|(tree, _)| tree))
            .cloned()
            .collect();
        Self {
            all,
            plugin,
            host,
            framework,
            native,
            restart,
        }
    }

    /// Counts the folders the plugin came to import from since the trees were made, and returns
    /// those.
    pub(super) fn add_plugin_folders(&mut self, folders: &[PathBuf]) -> Vec<Tree> {
        let added: Vec<Tree> = folders
            .iter()
            .filter(|folder| !self.plugin.iter().any(|known| known.path == **folder))
            .map(|folder| tree(folder, &NOT_WATCHED))
            .collect();
        self.plugin.extend_from_slice(&added);
        self.all.extend_from_slice(&added);
        added
    }
}

/// The restart inputs already named: each is named once per run.
#[derive(Debug, Default)]
pub(super) struct Notices(BTreeSet<PathBuf>);

/// What the edits of one quiet window ask for.
#[derive(Debug, Default)]
pub(super) struct Batch {
    pub(super) is_framework_edited: bool,
    /// The Kotlin host's sources, or what a build addon is made from: either prepares again.
    pub(super) is_generator_edited: bool,
    pub(super) is_plugin_edited: bool,
}

impl Notices {
    /// Names a changed input a running loop cannot apply.
    pub(super) fn note(&mut self, trees: &Trees, file: &Path) {
        for (_, input) in trees.restart.iter().filter(|(tree, _)| tree.holds(file)) {
            if self.0.insert(input.path.clone()) {
                println!("{} changed: {}", file.display(), input.advice);
            }
        }
    }
}

impl Batch {
    /// Takes one changed file, and answers whether anything has to be built for it.
    pub(super) fn note(
        &mut self,
        trees: &Trees,
        edits: &mut Edits,
        entrypoints_directory: &Path,
        (file, change): (&Path, Change),
    ) -> bool {
        let is_test = file.to_string_lossy().ends_with(TEST_SUFFIX);
        let is_framework = !is_test
            && trees
                .framework
                .as_ref()
                .is_some_and(|tree| tree.holds(file));
        let is_host = trees.host.holds(file);
        let is_plugin = trees.plugin.iter().any(|tree| tree.holds(file));
        let is_native = trees.native.iter().any(|tree| tree.holds(file));
        self.is_framework_edited |= is_framework;
        self.is_generator_edited |= is_host || is_native;
        self.is_plugin_edited |= is_plugin;
        if is_plugin {
            edits.note(file, change, entrypoints_directory);
        }
        is_framework || is_host || is_plugin || is_native
    }
}

#[cfg(test)]
mod tests;
