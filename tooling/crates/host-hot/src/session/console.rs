//! Prints what the app running in the IDE writes: the host appends it to a file of the exchange
//! folder (`host/.../dev/exchange/DevConsole.kt`), where a component that does not compile says so.

use std::fs::File;
use std::io::{Read as _, Seek as _, SeekFrom};
use std::path::{Path, PathBuf};

const FILE: &str = "app.log";

pub(super) struct Console {
    file: PathBuf,
    printed: u64,
}

impl Console {
    /// What an earlier run left is forgotten.
    pub(super) fn new(exchange: &Path) -> Self {
        let file = exchange.join(FILE);
        // There may be none
        let _ = std::fs::remove_file(&file);
        Self { file, printed: 0 }
    }

    /// The lines written since the last call; half a line waits for its end.
    pub(super) fn read(&mut self) -> Option<String> {
        let mut file = File::open(&self.file).ok()?;
        let length = file.metadata().ok()?.len();
        let is_started_over = length < self.printed;
        if is_started_over {
            self.printed = 0;
        }
        file.seek(SeekFrom::Start(self.printed)).ok()?;
        let mut added = Vec::new();
        file.read_to_end(&mut added).ok()?;
        let end = added.iter().rposition(|&byte| byte == b'\n')?;
        let lines = added.get(..end)?;
        self.printed += u64::try_from(lines.len() + 1).ok()?;
        Some(String::from_utf8_lossy(lines).into_owned())
    }

    pub(super) fn print(&mut self) {
        if let Some(lines) = self.read() {
            println!("{lines}");
        }
    }
}

#[cfg(test)]
mod tests {
    use crate::session::console::*;

    #[test]
    fn whole_lines_are_read_once() -> std::io::Result<()> {
        let folder = tempfile::tempdir()?;
        let mut console = Console::new(folder.path());
        assert_eq!(console.read(), None);
        std::fs::write(folder.path().join(FILE), "one\ntw")?;
        assert_eq!(console.read().as_deref(), Some("one"));
        assert_eq!(console.read(), None);
        std::fs::write(folder.path().join(FILE), "one\ntwo\n")?;
        assert_eq!(console.read().as_deref(), Some("two"));
        Ok(())
    }
}
