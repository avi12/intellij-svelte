//! Node's `path` functions the build uses: `resolve` and `join` on this platform, `posix.normalize`,
//! and `isAbsolute`.

use std::path::{Component, Path, PathBuf};

/// The path's components with `.` dropped and `..` applied, as Node's `normalize` does.
fn normalized(path: &Path) -> String {
    let mut out = PathBuf::new();
    for component in path.components() {
        match component {
            Component::CurDir => {}
            Component::ParentDir => {
                if matches!(out.components().next_back(), Some(Component::Normal(_))) {
                    out.pop();
                } else if !out.has_root() {
                    out.push("..");
                }
            }
            other => out.push(other),
        }
    }
    if out.as_os_str().is_empty() {
        return ".".to_owned();
    }
    out.to_string_lossy().into_owned()
}

/// `path.join(...parts)`.
pub(crate) fn join(parts: &[&str]) -> String {
    normalized(&parts.iter().collect::<PathBuf>())
}

/// `path.resolve(...parts)`: the parts joined, a relative result taken from the working directory.
pub(crate) fn resolve(parts: &[&str]) -> String {
    let joined = parts.iter().collect::<PathBuf>();
    let absolute = std::path::absolute(&joined).unwrap_or(joined);
    normalized(&absolute)
}

/// `path.posix.normalize(path)`.
pub(crate) fn posix_normalize(path: &str) -> String {
    if path.is_empty() {
        return ".".to_owned();
    }
    let is_absolute = path.starts_with('/');
    let has_trailing_slash = path.ends_with('/');
    let mut segments: Vec<&str> = Vec::new();
    for segment in path.split('/') {
        match segment {
            "" | "." => {}
            ".." => {
                if segments.last().is_some_and(|last| *last != "..") {
                    segments.pop();
                } else if !is_absolute {
                    segments.push("..");
                }
            }
            other => segments.push(other),
        }
    }
    let mut out = String::with_capacity(path.len() + 1);
    if is_absolute {
        out.push('/');
    }
    let body = segments.join("/");
    let is_current = body.is_empty() && !is_absolute;
    if is_current {
        out.push('.');
    }
    out.push_str(&body);
    let has_body = out.len() > usize::from(is_absolute);
    let keeps_trailing_slash = has_body && has_trailing_slash;
    if keeps_trailing_slash {
        out.push('/');
    }
    out
}

/// `path.isAbsolute(path)` on this platform.
pub(crate) fn is_absolute(path: &str) -> bool {
    let mut chars = path.chars();
    let first = chars.next();
    if cfg!(windows) {
        let is_separator = |character: Option<char>| matches!(character, Some('/' | '\\'));
        let is_drive = first.is_some_and(|letter| letter.is_ascii_alphabetic())
            && chars.next() == Some(':')
            && is_separator(chars.next());
        return is_separator(first) || is_drive;
    }
    first == Some('/')
}

#[cfg(test)]
mod tests {
    use crate::javascript::path::{is_absolute, posix_normalize};

    #[test]
    fn posix_normalize_keeps_a_trailing_slash_and_leading_parents() {
        assert_eq!(posix_normalize("/keymaps/Keys.xml"), "/keymaps/Keys.xml");
        assert_eq!(posix_normalize("./"), "./");
        assert_eq!(posix_normalize("/"), "/");
        assert_eq!(posix_normalize("a/../../b"), "../b");
        assert_eq!(posix_normalize("//x/../y/./a.xml"), "/y/a.xml");
        assert_eq!(posix_normalize("/.."), "/");
    }

    #[test]
    fn a_drive_is_absolute_on_windows_only() {
        assert_eq!(is_absolute("C:/x"), cfg!(windows));
        assert!(!is_absolute("x"));
    }
}
