//! A throwaway project on disk, and a compiler that needs no worker.

use std::path::{Path, PathBuf};

use crate::config::{canonical, Config, Defines, Profile};
use crate::module_id::ModuleId;

/// A profile like a Svelte host's.
pub(crate) fn profile() -> Profile {
    let owned = |values: &[&str]| values.iter().map(ToString::to_string).collect();
    Profile {
        conditions: owned(&[
            "development",
            "browser",
            "svelte",
            "module",
            "import",
            "default",
        ]),
        main_fields: owned(&["svelte", "browser", "module", "main"]),
        alias_fields: owned(&["browser"]),
        kept: owned(&["editor"]),
        compiled_suffixes: owned(&[".svelte", ".svelte.ts", ".svelte.js"]),
        env_prefix: "VITE_".to_owned(),
        mode: "development".to_owned(),
        is_serving_dependencies: false,
    }
}

pub(crate) struct Project {
    // Held so the directory lives as long as the project
    _directory: tempfile::TempDir,
    root: PathBuf,
}

impl Project {
    pub(crate) fn new(files: &[(&str, &str)]) -> Self {
        let directory = tempfile::tempdir().unwrap();
        let root = canonical(directory.path()).unwrap();
        let project = Self {
            _directory: directory,
            root,
        };
        for (path, content) in files {
            project.write(path, content);
        }
        project
    }

    pub(crate) fn root(&self) -> &Path {
        &self.root
    }

    pub(crate) fn write(&self, path: &str, content: &str) {
        let file = self.root.join(path);
        std::fs::create_dir_all(file.parent().unwrap()).unwrap();
        std::fs::write(file, content).unwrap();
    }

    /// The configuration of a server whose entry is `main.ts`.
    pub(crate) fn config(&self) -> Config {
        Config {
            watched: Vec::new(),
            root: self.root.clone(),
            entry: self.id("main.ts"),
            framework: None,
            hold: None,
            ignored: Vec::new(),
            aliases: Vec::new(),
            defines: Defines::default(),
            modules: Vec::new(),
            is_adopting: false,
            module_format: crate::config::ModuleFormat::Esm,
            profile: profile(),
        }
    }

    pub(crate) fn id(&self, path: &str) -> ModuleId {
        ModuleId::from_path(&self.root.join(path)).unwrap()
    }
}
