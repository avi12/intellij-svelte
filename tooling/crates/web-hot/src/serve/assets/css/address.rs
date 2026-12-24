//! Where the addresses of a stylesheet lead.

use std::path::{Component, Path, PathBuf};
use std::time::UNIX_EPOCH;

use hot_core::Mapping;
use percent_encoding::percent_decode_str;

use crate::urls::{encode, slashed, FILES};

/// A one-letter scheme is a Windows drive.
const SHORTEST_SCHEME: usize = 2;
const PACKAGES: &str = "node_modules";

/// Where a stylesheet is, and where the server is: a style element's URLs would otherwise be read
/// from the page's own address, which for a web view is not the server.
#[derive(Clone, Copy)]
pub(crate) struct Style<'a> {
    pub(crate) origin: &'a str,
    pub(crate) folder: &'a Path,
    pub(crate) aliases: &'a [Mapping],
}

/// Whether an address says by itself where it leads: another server, a fragment, or its own data.
pub(super) fn is_complete(target: &str) -> bool {
    let has_scheme = target.split_once(':').is_some_and(|(scheme, _)| {
        let is_scheme =
            |next: char| next.is_ascii_alphanumeric() || matches!(next, '+' | '-' | '.');
        scheme.len() >= SHORTEST_SCHEME && scheme.chars().all(is_scheme)
    });
    has_scheme || target.starts_with('#') || target.starts_with("//")
}

/// The path without its `.` and `..`.
fn normalized(path: &Path) -> PathBuf {
    let mut normal = PathBuf::new();
    for part in path.components() {
        match part {
            Component::CurDir => {}
            Component::ParentDir => {
                normal.pop();
            }
            _ => normal.push(part),
        }
    }
    normal
}

/// What tells the versions of a file apart, for a browser that would otherwise keep the first; none when it is not there.
fn version(file: &Path) -> Option<String> {
    let found = file.metadata().ok().filter(std::fs::Metadata::is_file)?;
    let written = found.modified().ok()?.duration_since(UNIX_EPOCH).ok()?;
    Some(format!("{:x}-{:x}", found.len(), written.as_millis()))
}

/// The URL the server answers with `file`, which another version of the file changes.
pub(crate) fn file_address(origin: &str, file: &Path, suffix: &str) -> String {
    let path = encode(&slashed(file));
    let query = version(file).map_or_else(String::new, |version| format!("?v={version}"));
    let suffix = match suffix.strip_prefix('?') {
        Some(asked) if !query.is_empty() => format!("&{asked}"),
        _ => suffix.to_owned(),
    };
    format!("{origin}{FILES}{path}{query}{suffix}")
}

impl Style<'_> {
    /// The file `path` names: a neighbour of the stylesheet, what an alias stands for, or a file of an installed
    /// package. One that is not there is taken for a neighbour.
    fn file(self, path: &str) -> PathBuf {
        let neighbour = normalized(&self.folder.join(path));
        let is_neighbour = path.starts_with('.') || neighbour.is_file();
        if is_neighbour {
            return neighbour;
        }
        let aliased = self.aliases.iter().find_map(|(name, target)| {
            let rest = path.strip_prefix(name.as_str())?;
            let is_whole = rest.is_empty() || rest.starts_with('/') || name.ends_with('/');
            is_whole.then(|| normalized(&target.join(rest.trim_start_matches('/'))))
        });
        let installed = || {
            let folders = self.folder.ancestors();
            let mut files = folders.map(|folder| folder.join(PACKAGES).join(path));
            files.find(|file| file.is_file())
        };
        aliased.or_else(installed).unwrap_or(neighbour)
    }

    /// The file an address names, and the query or fragment after it, as a font's `?hash` or `#iefix`.
    pub(super) fn named(self, target: &str) -> (PathBuf, &str) {
        let written = self.file(target);
        // A name may hold what an address would have to escape
        if written.is_file() {
            return (written, "");
        }
        let end = target.find(['?', '#']).unwrap_or(target.len());
        let (path, suffix) = target.split_at(end);
        let decoded = percent_decode_str(path).decode_utf8_lossy();
        (self.file(&decoded), suffix)
    }

    /// The address as one that leads there from any page, and the file it names, when that is the server's to say.
    pub(super) fn absolute(self, target: &str) -> Option<(String, Option<PathBuf>)> {
        let is_left_alone = target.is_empty() || is_complete(target);
        if is_left_alone {
            return None;
        }
        // `/a.png` is a public file
        if let Some(public) = target.strip_prefix('/') {
            return Some((format!("{}/{public}", self.origin), None));
        }
        let (file, suffix) = self.named(target);
        let address = file_address(self.origin, &file, suffix);
        Some((address, Some(file)))
    }
}
