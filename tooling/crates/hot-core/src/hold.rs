//! A host that cannot take updates yet: while its file stands, changes wait instead of being sent.

use std::path::PathBuf;
use std::time::Duration;

/// The file whose presence holds updates back, if the host named one.
pub(crate) struct Hold(Option<PathBuf>);

impl Hold {
    /// How often the file is looked at while a change waits for it to go.
    pub(crate) const POLL: Duration = Duration::from_millis(250);

    pub(crate) const fn new(file: Option<PathBuf>) -> Self {
        Self(file)
    }

    pub(crate) fn is_held(&self) -> bool {
        self.0.as_ref().is_some_and(|file| file.exists())
    }
}

#[cfg(test)]
mod tests {
    use crate::hold::Hold;

    #[test]
    fn updates_wait_only_while_the_file_stands() -> Result<(), Box<dyn std::error::Error>> {
        let folder = tempfile::tempdir()?;
        let file = folder.path().join("held");
        let hold = Hold::new(Some(file.clone()));
        assert!(!hold.is_held());
        std::fs::write(&file, "37")?;
        assert!(hold.is_held());
        std::fs::remove_file(&file)?;
        assert!(!hold.is_held());
        Ok(())
    }

    #[test]
    fn no_file_named_holds_nothing() {
        assert!(!Hold::new(None).is_held());
    }
}
