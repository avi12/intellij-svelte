//! The keys already read, one file per IDE build.

use std::fs;
use std::path::PathBuf;

use crate::error::{Error, Result};
use crate::output;
use crate::theme::keys::ThemeKeys;

pub(crate) struct Cache {
    folder: PathBuf,
}

impl Cache {
    pub(crate) fn of_user() -> Result<Self> {
        let home = std::env::home_dir().ok_or(Error::NoHome)?;
        Ok(Self {
            folder: home.join(".intellij-svelte").join("themes"),
        })
    }

    fn path(&self, build: &str) -> PathBuf {
        self.folder.join(format!("{build}.json"))
    }

    /// The keys of a build; nothing when none are cached, or when another version wrote them.
    pub(crate) fn load(&self, build: &str) -> Option<ThemeKeys> {
        let text = fs::read_to_string(self.path(build)).ok()?;
        serde_json::from_str::<ThemeKeys>(&text)
            .ok()
            .filter(ThemeKeys::is_current)
    }

    pub(crate) fn store(&self, keys: &ThemeKeys) -> Result<()> {
        let path = self.path(&keys.build);
        let text = serde_json::to_string(keys).map_err(|source| Error::Json {
            name: path.display().to_string(),
            source,
        })?;
        output::write(&path, &text)
    }
}
