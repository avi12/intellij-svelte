//! The jar a development run starts an IDE with, already holding its state the way a later build
//! can add to (`jvm/classes/fields.rs`). The classes of a built plugin are never touched.

use std::path::Path;

use crate::error::{Error, Result};
use crate::jvm::attach::swap::{hand, name_installed};
use crate::jvm::classes::{fields, hold, jar};

fn rewritten(file: &Path) -> Result<Vec<u8>> {
    let built = jar::read(file)?;
    let first = fields::rewrite(&built, &jar::Entries::new());
    jar::pack(&first.entries, file)
}

/// Leaves the rewritten jar for the hot-swap agent of an IDE about to start, which installs it
/// over `installed` before loading it. The build's own jar stays as Gradle wrote it.
pub(crate) fn hand_before_start(exchange: &Path, installed: &Path) -> Result<()> {
    let installed =
        std::path::absolute(installed).map_err(|source| Error::file(installed, source))?;
    std::fs::create_dir_all(exchange).map_err(|source| Error::file(exchange, source))?;
    name_installed(exchange, &installed)?;
    hand(exchange, &rewritten(&installed)?)
}

/// What `host-hot --rewrite <running jar or -> <built jar> <out jar>` does: writes the jar a JVM
/// running `running` would be handed, and says what waits. The host's own tests drive it.
pub(crate) fn rewrite_command(running: &Path, built: &Path, out: &Path) -> Result<()> {
    let is_first = running == Path::new("-");
    let bytes = if is_first {
        rewritten(built)?
    } else {
        let split = hold::split(&jar::read(running)?, &jar::read(built)?, true);
        for note in &split.notes {
            println!("note {note}");
        }
        for (class, why) in &split.held {
            println!("held {class}: {why}");
        }
        for class in &split.wake {
            println!("wake {class}");
        }
        for found in &split.platform {
            println!("platform {}", found.line());
        }
        jar::pack(&split.merged, built)?
    };
    std::fs::write(out, bytes).map_err(|source| Error::file(out, source))
}

/// Rewrites a jar no IDE has loaded.
pub(crate) fn rewrite_installed(installed: &Path) -> Result<()> {
    let bytes = rewritten(installed)?;
    std::fs::write(installed, bytes).map_err(|source| Error::file(installed, source))
}
