//! The check that the Kotlin host and the package's built code speak one protocol version.

use std::fs;
use std::path::{Path, PathBuf};

use crate::error::{Error, Result};
use crate::host_project::files;

/// The host's side of the protocol version, under the host folder.
const HOST_PROTOCOL_FILE: &str = "src/main/kotlin/com/avi12/intellijsvelte/wire/MessageType.kt";
const HOST_PROTOCOL_VERSION: &str = "val PROTOCOL_VERSION: Int get() = ";

/// The version the text declares, as written.
fn declared_version(text: &str) -> Option<&str> {
    text.match_indices(HOST_PROTOCOL_VERSION)
        .filter_map(|(start, found)| text.get(start + found.len()..))
        .find_map(|rest| {
            let end = rest
                .find(|next: char| !next.is_ascii_digit())
                .unwrap_or(rest.len());
            rest.get(..end).filter(|digits| !digits.is_empty())
        })
}

/// Refuses a Kotlin host that speaks another protocol version than the package's built code: a
/// linked package whose `dist` is older or newer than its `host/` would install a plugin that fails
/// as it starts.
pub fn assert_protocol_pair(template: &Path, protocol_version: u32) -> Result<()> {
    let file: PathBuf = template
        .components()
        .chain(Path::new(HOST_PROTOCOL_FILE).components())
        .collect();
    let text = files::naming(&file, fs::read(&file))?;
    let text = String::from_utf8_lossy(&text);
    let found = declared_version(&text);
    let is_paired = found == Some(protocol_version.to_string().as_str());
    if is_paired {
        return Ok(());
    }

    Err(Error::Build(format!(
        "{} speaks protocol version {}, but the built intellij-svelte (dist) speaks \
         {protocol_version}. Run `bun install && bun run build` in {}.",
        file.display(),
        found.unwrap_or("(none)"),
        template.parent().unwrap_or(template).display()
    )))
}
