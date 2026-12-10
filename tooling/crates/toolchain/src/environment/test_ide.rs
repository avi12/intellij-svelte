//! The one test IDE of `dev --sandbox`: its settings, caches and logs live outside every plugin, so
//! that what is accepted in it once (a license, a trust prompt) holds for every plugin and every
//! later run.

use std::path::Path;

use crate::environment::ide_home::product_info;
use crate::environment::machine::{IdeOnMachine, Machine, Platform};
use crate::error::{from_json, to_json, Result};
use crate::javascript::path::join;

/// Where this OS keeps an application's data.
fn data_folder(machine: &Machine) -> String {
    match machine.platform {
        Platform::Windows => machine.folder_or_home("LOCALAPPDATA", &["AppData", "Local"]),
        Platform::Mac => machine.under_home(&["Library", "Application Support"]),
        Platform::Linux => machine.folder_or_home("XDG_DATA_HOME", &[".local", "share"]),
    }
}

/// The folder of the test IDE for an IDE install, one per product and version.
fn test_ide_folder(ide_home: &str, machine: &Machine) -> String {
    let version = product_info(ide_home)
        .and_then(|info| info.data_directory_name)
        .unwrap_or_else(|| {
            Path::new(ide_home)
                .file_name()
                .map_or_else(String::new, |name| name.to_string_lossy().into_owned())
        });
    join(&[
        &data_folder(machine),
        "intellij-svelte",
        "test-ide",
        &version,
    ])
}

/// `{ ideHome, machine }` to the folder of the test IDE, which the first run makes.
pub fn test_ide_folder_json(input: &str) -> Result<String> {
    let IdeOnMachine { ide_home, machine } = from_json(input)?;
    to_json(&test_ide_folder(&ide_home, &machine))
}

#[cfg(test)]
mod tests {
    use std::fs;

    use crate::environment::machine::windows_machine;
    use crate::environment::test_ide::test_ide_folder;
    use crate::javascript::path::join;

    #[test]
    fn the_test_ide_lives_in_the_users_data_folder_one_per_ide_version() {
        let folder = tempfile::tempdir().unwrap();
        let ide_home = folder.path().to_str().unwrap();
        let info =
            r#"{"name":"WebStorm","buildNumber":"263.1","dataDirectoryName":"WebStorm2026.3"}"#;
        fs::write(join(&[ide_home, "product-info.json"]), info).unwrap();
        let machine = windows_machine("home", &[("LOCALAPPDATA", "local")]);

        assert_eq!(
            test_ide_folder(ide_home, &machine),
            join(&["local", "intellij-svelte", "test-ide", "WebStorm2026.3"])
        );
    }
}
