//! The second process of the same plugin, the frontend of split mode: it mirrors what `dev` hands
//! the first, so each process swaps its own classes and answers for itself.

use std::fs::{self, File};
use std::io;
use std::path::{Path, PathBuf};
use std::thread;

use crate::exchange::{
    installed_jar, modified, plugin_folder_of, FRONTEND, INSTALLED_FILE, NEXT_FILE, PENDING_FILE,
};
use crate::report;
use crate::wake::Wake;

/// Gives the second process an exchange folder of its own inside the first's, kept up to date by
/// a thread of its own that only writes in that folder.
pub(crate) fn follow(source: PathBuf, plugins: Option<PathBuf>) -> io::Result<PathBuf> {
    let own = source.join(FRONTEND);
    fs::create_dir_all(&own)?;
    let mirrored = own.clone();
    thread::Builder::new()
        .name("intellij-svelte-hotswap-follow".to_owned())
        .spawn(move || {
            let wake = Wake::new(&source);
            loop {
                if let Err(error) = mirror(&source, &mirrored, plugins.as_deref()) {
                    report(&error.to_string());
                }
                wake.sleep();
            }
        })?;
    Ok(own)
}

/// Names the same plugin's jar among this process's plugins, then copies the handed jar, with its
/// time, when it is newer.
pub(crate) fn mirror(source: &Path, own: &Path, plugins: Option<&Path>) -> io::Result<()> {
    if let Some(installed) = installed_jar(source) {
        let mine = plugins
            .zip(plugin_folder_of(&installed))
            .and_then(|(plugins, folder)| {
                Some(
                    plugins
                        .join(folder.file_name()?)
                        .join("lib")
                        .join(installed.file_name()?),
                )
            });
        let jar = mine.filter(|mine| mine.exists()).unwrap_or(installed);
        fs::write(own.join(INSTALLED_FILE), jar.to_string_lossy().as_bytes())?;
    }
    let handed = source.join(NEXT_FILE);
    let copy = own.join(NEXT_FILE);
    let Some(handed_time) = modified(&handed) else {
        return Ok(());
    };
    let is_newer = modified(&copy).is_none_or(|copied| handed_time > copied);
    if !is_newer {
        return Ok(());
    }
    let whole = own.join(PENDING_FILE);
    fs::copy(&handed, &whole)?;
    File::options()
        .write(true)
        .open(&whole)?
        .set_modified(handed_time)?;
    fs::rename(&whole, &copy)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_second_process_follows_the_exchange_with_its_own_copy_of_the_plugin() -> io::Result<()> {
        let root = tempfile::tempdir()?;
        let source = root.path().join("exchange");
        let own = source.join(FRONTEND);
        let installed = root
            .path()
            .join("host")
            .join("plugin")
            .join("lib")
            .join("plugin.jar");
        let mine = root
            .path()
            .join("frontend")
            .join("plugin")
            .join("lib")
            .join("plugin.jar");
        for jar in [&installed, &mine] {
            fs::create_dir_all(jar.parent().unwrap())?;
            fs::write(jar, "old")?;
        }
        fs::create_dir_all(&own)?;
        fs::write(
            source.join(INSTALLED_FILE),
            installed.to_string_lossy().as_bytes(),
        )?;
        fs::write(source.join(NEXT_FILE), "new")?;

        mirror(&source, &own, Some(&root.path().join("frontend")))?;

        assert_eq!(
            fs::read_to_string(own.join(INSTALLED_FILE))?,
            mine.to_string_lossy()
        );
        assert_eq!(fs::read_to_string(own.join(NEXT_FILE))?, "new");
        assert_eq!(
            modified(&own.join(NEXT_FILE)),
            modified(&source.join(NEXT_FILE))
        );
        Ok(())
    }
}
