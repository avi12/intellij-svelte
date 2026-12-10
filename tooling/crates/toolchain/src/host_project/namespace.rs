//! Each plugin's host gets a package of its own: the platform keys a service by its class name,
//! across plugins, so two hosts with the same names would hand one plugin the other's services
//! (`ClassCastException`). Every file is written under the shared package and moved here in one
//! pass, so nothing that writes the host has to know the plugin's own.

use std::borrow::Cow;
use std::fs;
use std::path::{Path, PathBuf};

use rayon::prelude::*;
use sha2::{Digest, Sha256};

use crate::error::Result;
use crate::hex::hex;
use crate::host_project::files;
use crate::host_project::template::SOURCES;

const NAMING_EXTENSIONS: [&str; 5] = ["kt", "java", "xml", "json", "properties"];
const READABLE_LENGTH: usize = 24;
/// Bytes of the hash in a package name, two hexadecimal digits each.
const HASH_BYTES: usize = 4;

/// The shared package of the host and the plugin's own below it.
#[derive(Debug, Clone)]
pub struct Namespace {
    shared: String,
    segment: String,
}

impl Namespace {
    /// The package of the plugin with this id below `host_package`: readable from the id, unique
    /// by its hash.
    pub fn new(host_package: &str, plugin_id: &str) -> Self {
        let words: String = plugin_id
            .rsplit('.')
            .next()
            .unwrap_or_default()
            .chars()
            .filter(char::is_ascii_alphanumeric)
            .take(READABLE_LENGTH)
            .map(|character| character.to_ascii_lowercase())
            .collect();
        let digest = Sha256::digest(plugin_id);
        let hash = hex(digest.get(..HASH_BYTES).unwrap_or_default());
        Self {
            shared: host_package.to_owned(),
            segment: format!("p_{words}_{hash}"),
        }
    }

    /// A host file's text with every class name in the plugin's own package; unchanged for a file
    /// that names none.
    pub fn text<'text>(&self, file: &Path, text: &'text str) -> Cow<'text, str> {
        let first = self.shared.split('.').next().unwrap_or_default();
        let is_untouched = !is_naming_file(file) || first.is_empty();
        if is_untouched {
            return Cow::Borrowed(text);
        }
        let mut out = String::new();
        let mut copied = 0;
        for (start, _) in text.match_indices(first) {
            let Some((length, separator)) = text.get(start..).and_then(|rest| self.name_at(rest))
            else {
                continue;
            };
            let end = start + length;
            out.push_str(text.get(copied..end).unwrap_or_default());
            out.push(separator);
            out.push_str(&self.segment);
            copied = end;
        }
        let is_unmoved = copied == 0;
        if is_unmoved {
            return Cow::Borrowed(text);
        }
        out.push_str(text.get(copied..).unwrap_or_default());
        Cow::Owned(out)
    }

    /// The length and separator of the shared package's name at the start of `text`, dotted in
    /// code and slashed in resource paths, when it is one to move.
    fn name_at(&self, text: &str) -> Option<(usize, char)> {
        let mut parts = self.shared.split('.');
        let mut rest = text.strip_prefix(parts.next()?)?;
        let separator = rest.chars().next().filter(|next| is_separator(*next))?;
        for part in parts {
            rest = rest.strip_prefix(separator)?.strip_prefix(part)?;
        }
        let stays = starts_word(rest) || is_hot_package(rest) || is_plugin_package(rest);
        (!stays).then_some((text.len() - rest.len(), separator))
    }
}

/// Whether a file of the host can name its classes.
fn is_naming_file(file: &Path) -> bool {
    file.extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| NAMING_EXTENSIONS.contains(&extension))
}

fn is_separator(character: char) -> bool {
    matches!(character, '.' | '/')
}

fn starts_word(text: &str) -> bool {
    text.starts_with(|next: char| next.is_ascii_alphanumeric() || next == '_')
}

/// `dev.hot` stays shared: the dev server's class rewriter names it (`jvm/classes/fields/names.rs`),
/// it holds no service, and each plugin's class loader has its own copy.
fn is_hot_package(rest: &str) -> bool {
    rest.strip_prefix(is_separator)
        .and_then(|rest| rest.strip_prefix("dev"))
        .and_then(|rest| rest.strip_prefix(is_separator))
        .and_then(|rest| rest.strip_prefix("hot"))
        .is_some_and(|rest| !starts_word(rest))
}

/// A name already in a plugin's package stays, so a file a regeneration left in place is not moved
/// twice.
fn is_plugin_package(rest: &str) -> bool {
    rest.strip_prefix(is_separator)
        .and_then(|rest| rest.strip_prefix("p_"))
        .map(|rest| {
            rest.trim_start_matches(|next: char| next.is_ascii_lowercase() || next.is_ascii_digit())
        })
        .and_then(|rest| rest.strip_prefix('_'))
        .and_then(|rest| rest.as_bytes().get(..HASH_BYTES * 2))
        .is_some_and(|hash| {
            hash.iter()
                .all(|digit| matches!(digit, b'0'..=b'9' | b'a'..=b'f'))
        })
}

/// Moves every class name of a written host project into the plugin's own package, but for the
/// plugin's own code in `user_code_folder`. The files stay where they are: Kotlin does not tie a
/// folder to a package, and the dev server and the build name sources by their path.
pub fn namespace_host(
    host_directory: &Path,
    namespace: &Namespace,
    user_code_folder: &str,
) -> Result<()> {
    let user_code = normalized(&host_directory.join(user_code_folder));
    move_folder(&host_directory.join(SOURCES), namespace, &user_code)
}

/// The path with this platform's separators, as text.
fn normalized(path: &Path) -> String {
    path.components()
        .collect::<PathBuf>()
        .to_string_lossy()
        .into_owned()
}

fn move_folder(folder: &Path, namespace: &Namespace, user_code: &str) -> Result<()> {
    files::entries(folder)?.par_iter().try_for_each(|entry| {
        let file = entry.path();
        let kind = files::naming(&file, entry.file_type())?;
        if kind.is_dir() {
            return move_folder(&file, namespace, user_code);
        }
        let is_host_file =
            kind.is_file() && is_naming_file(&file) && !normalized(&file).starts_with(user_code);
        if !is_host_file {
            return Ok(());
        }
        let bytes = files::naming(&file, fs::read(&file))?;
        let text = String::from_utf8_lossy(&bytes);
        let Cow::Owned(moved) = namespace.text(&file, &text) else {
            return Ok(());
        };
        files::write(&file, moved)
    })
}

#[cfg(test)]
mod tests {
    use std::path::Path;

    use crate::host_project::namespace::Namespace;

    #[test]
    fn every_form_of_the_shared_name_moves_but_the_ones_that_stay() {
        let namespace = Namespace::new("com.example.host", "org.sample.To-Do");
        let moved = |text| namespace.text(Path::new("A.kt"), text).into_owned();
        let segment = &namespace.segment;
        assert!(segment.starts_with("p_todo_"));
        assert_eq!(
            moved("com.example.host.a com/example/host/b com.example.host"),
            format!(
                "com.example.host.{segment}.a com/example/host/{segment}/b com.example.host.{segment}"
            )
        );
        for stays in [
            "com.example.hostile",
            "com.example/host",
            "com.example.host.dev.hot.A",
            "com.example.host/dev/hot",
            "com.example.host.p_other_0123abcd.A",
        ] {
            assert_eq!(moved(stays), stays);
        }
        assert_ne!(
            moved("com.example.host.dev.hotter"),
            "com.example.host.dev.hotter"
        );
    }

    #[test]
    fn a_file_that_cannot_name_a_class_is_left_alone() {
        let namespace = Namespace::new("com.example.host", "a.b");
        let text = "com.example.host";
        assert_eq!(namespace.text(Path::new("gradlew"), text), text);
    }
}
