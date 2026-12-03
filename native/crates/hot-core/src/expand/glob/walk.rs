//! The paths of a glob: where a pattern starts, which files lie under it, and how each is named.

use std::path::Path;

const DEPENDENCIES: &str = "node_modules";
const HIDDEN: char = '.';
const WILDCARDS: [char; 4] = ['*', '?', '[', '{'];

/// The pattern as an absolute one with no `.` or `..` parts.
pub(super) fn absolute(pattern: &str, root: &str, folder: &str) -> Result<String, String> {
    let (base, rest) = if let Some(rest) = pattern.strip_prefix('/') {
        (root, rest)
    } else if pattern.starts_with(HIDDEN) {
        (folder, pattern)
    } else {
        return Err(format!(
            "import.meta.glob: \"{pattern}\" must start with \"./\", \"../\" or \"/\""
        ));
    };
    let mut parts: Vec<&str> = base.split('/').collect();
    for part in rest.split('/') {
        match part {
            "." | "" => {}
            ".." => {
                parts.pop();
            }
            part => parts.push(part),
        }
    }
    Ok(parts.join("/"))
}

/// Every file that could match: those under the part of the pattern before its first wildcard.
/// Dependencies and hidden entries are walked only when the pattern names them itself.
pub(super) fn files(pattern: &str) -> Vec<String> {
    let literal = pattern
        .split('/')
        .take_while(|part| !part.contains(WILDCARDS))
        .collect::<Vec<_>>()
        .join("/");
    let mut found = Vec::new();
    if Path::new(&literal).is_file() {
        found.push(literal);
        return found;
    }
    let mut folders = vec![literal];
    while let Some(folder) = folders.pop() {
        let Ok(entries) = std::fs::read_dir(&folder) else {
            continue;
        };
        for entry in entries.flatten() {
            let Ok(name) = entry.file_name().into_string() else {
                continue;
            };
            let is_skipped = name == DEPENDENCIES || name.starts_with(HIDDEN);
            if is_skipped {
                continue;
            }
            let path = format!("{folder}/{name}");
            if entry.file_type().is_ok_and(|kind| kind.is_dir()) {
                folders.push(path);
            } else {
                found.push(path);
            }
        }
    }
    found
}

/// How the object names `file`: relative to `from`, which is the root for a rooted pattern.
pub(super) fn key(file: &str, from: &str, is_rooted: bool) -> String {
    let mut base: Vec<&str> = from.split('/').collect();
    let parts: Vec<&str> = file.split('/').collect();
    let shared = base
        .iter()
        .zip(&parts)
        .take_while(|(left, right)| left == right)
        .count();
    let climbs = base.split_off(shared).len();
    let below = parts.into_iter().skip(shared).collect::<Vec<_>>().join("/");
    if is_rooted {
        return format!("/{below}");
    }
    let is_below = climbs == 0;
    if is_below {
        return format!("./{below}");
    }
    format!("{}{below}", "../".repeat(climbs))
}
