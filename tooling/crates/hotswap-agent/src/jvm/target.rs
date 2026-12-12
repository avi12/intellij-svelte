//! The plugin in the running JVM, as a swap sees it (`swap::Target`).

use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};

use jni_sys::{jclass, jobject};

use crate::classes::Built;
use crate::jvm::jni::{int, object, Definition, Jni};
use crate::jvm::Jvm;
use crate::swap::{instance_of, missing_libraries, Defined, Failure, Loaded, Target};

const PLUGIN_DESCRIPTOR: (&str, &str) = (
    "getPluginDescriptor",
    "()Lcom/intellij/openapi/extensions/PluginDescriptor;",
);
const PLUGIN_PATH: (&str, &str) = ("getPluginPath", "()Ljava/nio/file/Path;");
const CLASS_PATH: (&str, &str) = ("getClassPath", "()Lcom/intellij/util/lang/ClassPath;");
const FILES: (&str, &str) = ("getFiles", "()Ljava/util/List;");
const ADD_FILES: (&str, &str) = ("addFiles", "(Ljava/util/Collection;)V");
const SIZE: (&str, &str) = ("size", "()I");
const GET: (&str, &str) = ("get", "(I)Ljava/lang/Object;");
const ADD: (&str, &str) = ("add", "(Ljava/lang/Object;)Z");
const FILE_NAME: (&str, &str) = ("getFileName", "()Ljava/nio/file/Path;");
const TO_PATH: (&str, &str) = ("toPath", "()Ljava/nio/file/Path;");
const GET_RESOURCE: (&str, &str) = ("getResource", "(Ljava/lang/String;)Ljava/net/URL;");
const LOAD_CLASS: (&str, &str) = ("loadClass", "(Ljava/lang/String;)Ljava/lang/Class;");

/// A loader seen during a swap: whether it is the plugin's, and its instance number.
#[derive(Clone, Copy)]
struct Seen {
    loader: jobject,
    is_own: bool,
    instance: u64,
}

pub(super) struct Plugin<'a> {
    jvm: &'a Jvm,
    jni: Jni,
    folder: Option<PathBuf>,
    loader: jobject,
}

impl<'a> Plugin<'a> {
    pub(super) fn new(jvm: &'a Jvm, jni: Jni, folder: Option<&Path>) -> Self {
        Self {
            jvm,
            jni,
            folder: folder.and_then(|folder| fs::canonicalize(folder).ok()),
            loader: std::ptr::null_mut(),
        }
    }

    /// Whether a loader is that of the plugin in the folder. Every plugin of this framework holds
    /// classes of the same names, so a name alone would pick another's.
    fn loads(&self, loader: jobject) -> bool {
        let Some(folder) = &self.folder else {
            return false;
        };
        let path = self
            .jni
            .call_object(loader, PLUGIN_DESCRIPTOR, &[])
            .and_then(|descriptor| self.jni.call_object(descriptor, PLUGIN_PATH, &[]))
            .and_then(|path| self.jni.to_text(path));
        path.ok()
            .and_then(|path| fs::canonicalize(path).ok())
            .is_some_and(|path| path == *folder)
    }

    fn seen(&self, seen: &mut Vec<Seen>, loader: jobject) -> Seen {
        if let Some(known) = seen
            .iter()
            .find(|known| self.jni.is_same(known.loader, loader))
        {
            return *known;
        }
        let is_own = self.loads(loader);
        let instance = if is_own {
            self.jni
                .to_text(loader)
                .map_or(0, |text| instance_of(&text))
        } else {
            0
        };
        let known = Seen {
            loader,
            is_own,
            instance,
        };
        seen.push(known);
        known
    }

    fn library_names(&self, class_path: jobject) -> Result<Vec<String>, String> {
        let files = self.jni.call_object(class_path, FILES, &[])?;
        let count = self.jni.call_int(files, SIZE, &[])?;
        (0..count)
            .map(|index| {
                let file = self.jni.call_object(files, GET, &[int(index)])?;
                let name = self.jni.call_object(file, FILE_NAME, &[])?;
                let text = self.jni.to_text(name);
                self.jni.delete_local(name);
                self.jni.delete_local(file);
                text
            })
            .collect()
    }

    fn add_files(&self, class_path: jobject, added: &[&Path]) -> Result<(), String> {
        let list = self.jni.new_object("java/util/ArrayList", "()V", &[])?;
        for file in added {
            let name = self.jni.string(&file.to_string_lossy())?;
            let file =
                self.jni
                    .new_object("java/io/File", "(Ljava/lang/String;)V", &[object(name)])?;
            let path = self.jni.call_object(file, TO_PATH, &[])?;
            self.jni.call_boolean(list, ADD, &[object(path)])?;
        }
        self.jni.call_void(class_path, ADD_FILES, &[object(list)])
    }
}

impl Target for Plugin<'_> {
    type Class = jclass;

    fn redefinition_unsupported(&self) -> Option<String> {
        (!self.jvm.can_redefine).then(|| self.jvm.version.clone())
    }

    fn own_classes(&mut self, built: &Built) -> Result<Option<Loaded<jclass>>, Failure> {
        let jvmti = self.jvm.jvmti;
        let mut seen = Vec::new();
        let mut own: Vec<(String, jclass, u64, jobject)> = Vec::new();
        for class in jvmti.loaded_classes().map_err(Failure::of_jvm)? {
            let name = jvmti
                .class_name(class)
                .filter(|name| built.classes.contains_key(name));
            let Some(name) = name else {
                self.jni.delete_local(class);
                continue;
            };
            let loader = jvmti.class_loader(class).map_err(Failure::of_jvm)?;
            let found = (!loader.is_null()).then(|| self.seen(&mut seen, loader));
            match found {
                Some(known) if known.is_own => {
                    own.push((name, class, known.instance, known.loader));
                }
                _ => self.jni.delete_local(class),
            }
        }
        let Some(newest) = own.iter().map(|(_, _, instance, _)| *instance).max() else {
            return Ok(None);
        };
        let mut loaded: HashMap<String, Vec<jclass>> = HashMap::new();
        for (name, class, instance, loader) in own {
            let is_newest = instance == newest;
            if is_newest {
                loaded.entry(name).or_default().push(class);
                self.loader = loader;
            }
        }
        Ok(Some(loaded))
    }

    fn is_modifiable(&mut self, class: &jclass) -> bool {
        self.jvm.jvmti.is_modifiable(*class)
    }

    fn is_in_jar(&mut self, name: &str) -> bool {
        let Ok(resource) = self.jni.string(&format!("{name}.class")) else {
            return false;
        };
        let found = self
            .jni
            .call_object(self.loader, GET_RESOURCE, &[object(resource)]);
        self.jni.delete_local(resource);
        found.is_ok_and(|url| {
            self.jni.delete_local(url);
            !url.is_null()
        })
    }

    fn add_libraries(&mut self, listed: &[PathBuf]) -> Result<usize, Failure> {
        if listed.is_empty() {
            return Ok(0);
        }
        // The IDE's `UrlClassLoader` and its `ClassPath`
        let class_path = self
            .jni
            .call_object(self.loader, CLASS_PATH, &[])
            .map_err(Failure::of_jvm)?;
        let held = self.library_names(class_path).map_err(Failure::of_jvm)?;
        let added = missing_libraries(listed, &held);
        if !added.is_empty() {
            self.add_files(class_path, &added)
                .map_err(Failure::of_jvm)?;
        }
        Ok(added.len())
    }

    fn define(&mut self, name: &str, bytes: &[u8]) -> Result<Defined<jclass>, Failure> {
        match self
            .jni
            .define_class(name, self.loader, bytes)
            .map_err(Failure::of_jvm)?
        {
            Definition::Defined => Ok(Defined::Added),
            Definition::Missing(what) => Ok(Defined::MissingClass(what)),
            Definition::Failed => {
                // Read by the loader while a subclass was defined: it is loaded now
                let dotted = self
                    .jni
                    .string(&name.replace('/', "."))
                    .map_err(Failure::of_jvm)?;
                let class = self
                    .jni
                    .call_object(self.loader, LOAD_CLASS, &[object(dotted)]);
                class.map(Defined::Loaded).map_err(Failure::of_jvm)
            }
        }
    }

    fn redefine(&mut self, changed: &[(&jclass, &[u8])]) -> Result<(), Failure> {
        let changed: Vec<(jclass, &[u8])> = changed
            .iter()
            .map(|(class, bytes)| (**class, *bytes))
            .collect();
        self.jvm.jvmti.redefine(&changed).map_err(Failure::of_jvm)
    }
}
