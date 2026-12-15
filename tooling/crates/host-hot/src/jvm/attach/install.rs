//! The plugin as files: in the sandbox Gradle builds, and in the IDE's plugins folder.

use std::path::{Path, PathBuf};
use std::time::SystemTime;

use crate::error::{Error, Result};
use crate::host::snapshot::files_under;
use crate::jvm::attach::sandbox::{millis, sandbox_folder};

/// Where replaced jars go: beside the plugins folder, so the IDE takes them for no plugin.
const TRASH_FOLDER: &str = "intellij-svelte-reload-trash";
const SANDBOX_PLUGINS: &str = "plugins_runIde";

/// The jars directly in a folder, in name order.
fn jars_in(folder: &Path) -> Vec<PathBuf> {
    let Ok(entries) = std::fs::read_dir(folder) else {
        return Vec::new();
    };
    let mut jars: Vec<PathBuf> = entries
        .flatten()
        .map(|entry| entry.path())
        .filter(|path| path.extension().is_some_and(|found| found == "jar"))
        .collect();
    jars.sort();
    jars
}

/// The plugin's own jar among a library folder's, which may hold the libraries it depends on too.
fn plugin_jar(library: &Path, plugin_name: &str) -> Option<PathBuf> {
    let prefix = format!("{plugin_name}-");
    let jars = jars_in(library);
    let own = jars.iter().find(|jar| {
        jar.file_name()
            .is_some_and(|name| name.to_string_lossy().starts_with(&prefix))
    });
    own.or_else(|| jars.first()).cloned()
}

/// The sandboxes of the plugin, one per IDE version.
fn sandbox_versions(host_directory: &Path, plugin_name: &str) -> Vec<PathBuf> {
    let sandbox = sandbox_folder(host_directory).join(plugin_name);
    let Ok(entries) = std::fs::read_dir(sandbox) else {
        return Vec::new();
    };
    let mut versions: Vec<PathBuf> = entries.flatten().map(|entry| entry.path()).collect();
    versions.sort();
    versions
}

/// The plugin as the newest sandbox holds it.
pub(crate) fn sandbox_plugin(host_directory: &Path, plugin_name: &str) -> Option<PathBuf> {
    sandbox_versions(host_directory, plugin_name)
        .into_iter()
        .map(|version| version.join(SANDBOX_PLUGINS).join(plugin_name))
        .rfind(|folder| !jars_in(&folder.join("lib")).is_empty())
}

/// The jar of the plugin as the newest sandbox holds it.
pub(crate) fn sandbox_jar(host_directory: &Path, plugin_name: &str) -> Option<PathBuf> {
    let folder = sandbox_plugin(host_directory, plugin_name)?;
    plugin_jar(&folder.join("lib"), plugin_name)
}

/// The jar of the plugin in a plugins folder, which a running IDE may have loaded.
pub(crate) fn installed_jar(plugins_folder: &Path, plugin_name: &str) -> Option<PathBuf> {
    plugin_jar(&plugins_folder.join(plugin_name).join("lib"), plugin_name)
}

/// The hot-swap folder of one plugin of the IDE whose plugins folder this is.
pub(crate) fn swap_folder(plugins_folder: &Path, plugin_name: &str) -> PathBuf {
    tool_folders::plugin_exchange(plugins_folder, plugin_name)
}

/// Moves a library's jars away: the IDE maps them, which Windows lets rename but not overwrite.
fn move_aside(library: &Path, trash: &Path) -> Result<()> {
    std::fs::create_dir_all(trash).map_err(|source| Error::file(trash, source))?;
    for old in files_under(trash) {
        // One the IDE still maps stays for a later time
        let _ = std::fs::remove_file(old);
    }
    let now = millis(SystemTime::now());
    for jar in jars_in(library) {
        let Some(name) = jar.file_name() else {
            continue;
        };
        let target = trash.join(format!("{now}-{}", name.to_string_lossy()));
        std::fs::rename(&jar, target).map_err(|source| Error::file(&jar, source))?;
    }
    Ok(())
}

fn is_same_file(first: &Path, second: &Path) -> bool {
    let read = |file: &Path| std::fs::read(file).ok();
    read(first).is_some_and(|content| read(second).as_ref() == Some(&content))
}

/// Copies a file over unless the target already holds the same bytes.
pub(crate) fn copy_changed(from: &Path, to: &Path) -> Result<()> {
    if is_same_file(from, to) {
        return Ok(());
    }
    if let Some(folder) = to.parent() {
        std::fs::create_dir_all(folder).map_err(|source| Error::file(folder, source))?;
    }
    let content = std::fs::read(from).map_err(|source| Error::file(from, source))?;
    std::fs::write(to, content).map_err(|source| Error::file(to, source))
}

/// Puts the plugin's app (the files Node runs, which the IDE never holds open) as the sandbox
/// holds it into a plugins folder, so a running IDE starts the app the latest build wrote.
pub(crate) fn attach_app(
    host_directory: &Path,
    plugin_name: &str,
    plugins_folder: &Path,
) -> Result<()> {
    let Some(source) = sandbox_plugin(host_directory, plugin_name) else {
        return Ok(());
    };
    copy_app(&source, &plugins_folder.join(plugin_name))
}

fn copy_app(source: &Path, target: &Path) -> Result<()> {
    let app = source.join("app");
    for file in files_under(&app) {
        if let Ok(relative) = file.strip_prefix(&app) {
            copy_changed(&file, &target.join("app").join(relative))?;
        }
    }
    Ok(())
}

/// Puts the plugin, as the sandbox holds it, into a plugins folder, and answers the folder.
pub(crate) fn attach_plugin(
    host_directory: &Path,
    plugin_name: &str,
    plugins_folder: &Path,
) -> Result<PathBuf> {
    let source = sandbox_plugin(host_directory, plugin_name).ok_or_else(|| {
        Error::Failed(format!(
            "No prepared plugin \"{plugin_name}\" in the sandbox of {}",
            host_directory.display()
        ))
    })?;
    let target = plugins_folder.join(plugin_name);
    let library = target.join("lib");
    std::fs::create_dir_all(&library).map_err(|source| Error::file(&library, source))?;
    copy_app(&source, &target)?;
    let built = jars_in(&source.join("lib"));
    let installed = |jar: &Path| jar.file_name().map(|name| library.join(name));
    let is_same = jars_in(&library).len() == built.len()
        && built
            .iter()
            .all(|jar| installed(jar).is_some_and(|found| is_same_file(jar, &found)));
    if is_same {
        return Ok(target);
    }
    move_aside(&library, &plugins_folder.with_file_name(TRASH_FOLDER))?;
    for jar in &built {
        if let Some(to) = installed(jar) {
            copy_changed(jar, &to)?;
        }
    }
    Ok(target)
}

/// Moves the jars of every sandbox aside, so Gradle can write new ones while the IDE runs.
pub(crate) fn move_jars_aside(host_directory: &Path, plugin_name: &str) -> Result<()> {
    for version in sandbox_versions(host_directory, plugin_name) {
        let library = version.join(SANDBOX_PLUGINS).join(plugin_name).join("lib");
        if library.is_dir() {
            move_aside(&library, &version.join("reload-trash"))?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use std::fs;

    use crate::jvm::attach::install::*;

    #[test]
    fn two_plugins_of_one_ide_hand_over_through_folders_of_their_own() {
        let plugins = Path::new("ide").join("plugins");
        let first = swap_folder(&plugins, "first");
        let second = swap_folder(&plugins, "second");
        assert_ne!(first, second);
        assert_eq!(first.parent(), second.parent());
    }

    #[test]
    fn installing_moves_changed_jars_aside_and_leaves_same_ones() -> Result<()> {
        let folder = tempfile::tempdir().unwrap();
        let host = folder.path().join("host");
        let built = sandbox_folder(&host).join("plugin/IC-1/plugins_runIde/plugin/lib");
        let plugins = folder.path().join("ide/plugins");
        fs::create_dir_all(&built).unwrap();
        fs::write(built.join("plugin.jar"), "one").unwrap();
        attach_plugin(&host, "plugin", &plugins)?;
        let installed = installed_jar(&plugins, "plugin").unwrap();
        let trash = plugins.with_file_name(TRASH_FOLDER);
        attach_plugin(&host, "plugin", &plugins)?;
        assert_eq!(files_under(&trash).len(), 0);
        fs::write(built.join("plugin.jar"), "two").unwrap();
        attach_plugin(&host, "plugin", &plugins)?;
        assert_eq!(fs::read_to_string(installed).unwrap(), "two");
        assert_eq!(files_under(&trash).len(), 1);
        Ok(())
    }

    #[test]
    fn the_plugins_own_jar_is_not_taken_for_a_library_beside_it() {
        let folder = tempfile::tempdir().unwrap();
        let library = folder.path().join("plugin/lib");
        fs::create_dir_all(&library).unwrap();
        fs::write(library.join("annotations-1.jar"), "library").unwrap();
        fs::write(library.join("plugin-1.0.jar"), "own").unwrap();
        let found = installed_jar(folder.path(), "plugin").unwrap();
        assert_eq!(found, library.join("plugin-1.0.jar"));
    }

    #[test]
    fn the_app_moves_while_the_installed_jar_stays() -> Result<()> {
        let folder = tempfile::tempdir().unwrap();
        let host = folder.path().join("host");
        let built = sandbox_folder(&host).join("plugin/IC-1/plugins_runIde/plugin");
        let plugins = folder.path().join("ide/plugins");
        fs::create_dir_all(built.join("lib")).unwrap();
        fs::create_dir_all(built.join("app")).unwrap();
        fs::write(built.join("lib/plugin.jar"), "one").unwrap();
        fs::write(built.join("app/main.mjs"), "old").unwrap();
        attach_plugin(&host, "plugin", &plugins)?;
        fs::write(built.join("lib/plugin.jar"), "two").unwrap();
        fs::write(built.join("app/main.mjs"), "new").unwrap();
        attach_app(&host, "plugin", &plugins)?;
        let installed = plugins.join("plugin");
        assert_eq!(
            fs::read_to_string(installed.join("app/main.mjs")).unwrap(),
            "new"
        );
        assert_eq!(
            fs::read_to_string(installed.join("lib/plugin.jar")).unwrap(),
            "one"
        );
        Ok(())
    }
}
