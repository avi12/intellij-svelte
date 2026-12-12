//! The plugins folder of the developer's own IDE, as its `product-info.json` names it.

use std::path::Path;

use crate::environment::ide_home::product_info;
use crate::environment::machine::{IdeOnMachine, Machine, Platform};
use crate::error::{from_json, to_json, Error, Result};
use crate::javascript::path::join;

const VENDOR: &str = "JetBrains";
const PLUGINS: &str = "plugins";

/// The settings folder and the plugins folder of one IDE.
#[derive(Debug)]
pub(crate) struct UserFolders {
    pub(crate) settings: String,
    pub(crate) plugins: String,
}

/// The folders an IDE of this data directory name uses on this OS.
pub(crate) fn user_folders(name: &str, machine: &Machine) -> UserFolders {
    let settings = match machine.platform {
        Platform::Windows => {
            let roaming = machine.folder_or_home("APPDATA", &["AppData", "Roaming"]);
            join(&[&roaming, VENDOR, name])
        }
        Platform::Mac => machine.under_home(&["Library", "Application Support", VENDOR, name]),
        Platform::Linux => {
            return UserFolders {
                settings: machine.under_home(&[".config", VENDOR, name]),
                plugins: machine.under_home(&[".local", "share", VENDOR, name]),
            };
        }
    };
    let plugins = join(&[&settings, PLUGINS]);
    UserFolders { settings, plugins }
}

/// The plugins folder, which a fresh IDE may not have made yet; fails when that IDE has no settings
/// of this user, saying what to pass instead.
fn user_plugins_folder(ide_home: &str, machine: &Machine) -> Result<String> {
    let folders = product_info(ide_home)
        .and_then(|info| info.data_directory_name)
        .map(|name| user_folders(&name, machine));
    let missing = match folders {
        Some(found) if Path::new(&found.settings).exists() => return Ok(found.plugins),
        Some(found) => format!("no {}", found.settings),
        None => "its product-info.json names no data directory".to_owned(),
    };
    Err(Error::Build(format!(
        "cannot find your own IDE's plugins folder for {ide_home} ({missing}): start that IDE once, pass --attach <plugins folder>, or run a sandbox IDE with --sandbox"
    )))
}

/// `{ ideHome, machine }` to the plugins folder of that IDE's own settings.
pub fn user_plugins_folder_json(input: &str) -> Result<String> {
    let IdeOnMachine { ide_home, machine } = from_json(input)?;
    to_json(&user_plugins_folder(&ide_home, &machine)?)
}

#[cfg(test)]
mod tests {
    use std::fs;

    use crate::environment::ide_plugins::user_plugins_folder;
    use crate::environment::machine::windows_machine;
    use crate::javascript::path::join;

    #[test]
    fn is_the_plugins_folder_of_that_ides_settings_and_an_error_before_there_are_any() {
        let folder = tempfile::tempdir().unwrap();
        let root = folder.path().to_str().unwrap();
        let ide_home = join(&[root, "ide"]);
        fs::create_dir(&ide_home).unwrap();
        let info =
            r#"{"name":"WebStorm","buildNumber":"262.1","dataDirectoryName":"WebStorm2026.2"}"#;
        fs::write(join(&[&ide_home, "product-info.json"]), info).unwrap();
        let machine = windows_machine(root, &[("APPDATA", root)]);

        let refused = user_plugins_folder(&ide_home, &machine).unwrap_err();
        assert!(refused.to_string().contains("--sandbox"));
        let settings = join(&[root, "JetBrains", "WebStorm2026.2"]);
        fs::create_dir_all(&settings).unwrap();
        assert_eq!(
            user_plugins_folder(&ide_home, &machine).unwrap(),
            join(&[&settings, "plugins"])
        );
    }
}
