//! A module that mounts a page, made one that can run again in the page as it is.

use crate::app::{COMPONENTS_PATH, MOUNTS_PATH};

const IMPORT_START: &str = "import {";
const IMPORT_FROM: &str = "from \"";
const IMPORT_END: &str = "\";";
const SVELTE: &str = "/node_modules/svelte/";
const MOUNT: &str = "mount";
const ALIAS: &str = " as ";

/// `import { a, mount as b } from "<svelte>";`, taken apart around its `mount`.
struct MountImport<'a> {
    before: &'a str,
    others: Vec<&'a str>,
    local: &'a str,
    target: &'a str,
    after: &'a str,
}

impl<'a> MountImport<'a> {
    /// The import that starts after `before`, when it is one of Svelte's `mount`.
    fn parse(before: &'a str, statement: &'a str) -> Option<Self> {
        let (names, rest) = statement.split_once('}')?;
        let (target, after) = rest
            .trim_start()
            .strip_prefix(IMPORT_FROM)?
            .split_once(IMPORT_END)?;
        if !target.contains(SVELTE) {
            return None;
        }
        let mut local = None;
        let mut others = Vec::new();
        for name in names
            .split(',')
            .map(str::trim)
            .filter(|name| !name.is_empty())
        {
            let (imported, bound) = name.split_once(ALIAS).unwrap_or((name, name));
            let is_mount = imported == MOUNT;
            if is_mount {
                local = Some(bound);
            } else {
                others.push(name);
            }
        }
        Some(Self {
            before,
            others,
            local: local?,
            target,
            after,
        })
    }
}

fn mount_import(code: &str) -> Option<MountImport<'_>> {
    code.match_indices(IMPORT_START).find_map(|(start, found)| {
        let (before, statement) = code.split_at_checked(start)?;
        MountImport::parse(before, statement.strip_prefix(found)?)
    })
}

/// The mount import of a module that mounts a page, made one that remembers, and the module made
/// its own boundary: what it imports that cannot swap by itself mounts again, in place of what is
/// shown only once the new mount is up. What it imports has run by now, so the components'
/// new versions are shown first: the mount renders those.
pub(crate) fn remounting(code: &str) -> Option<String> {
    let MountImport {
        before,
        others,
        local,
        target,
        after,
    } = mount_import(code)?;
    let others: String = others.iter().flat_map(|name| [*name, ", "]).collect();
    Some(format!(
        "{before}import {{ {others}mount as __webHotMount, tick as __webHotTick, \
         unmount as __webHotUnmount }} from \"{target}\";\
         import {{ createMounts }} from \"{MOUNTS_PATH}\";\
         import {{ applyComponents as __webHotApplyComponents }} from \"{COMPONENTS_PATH}\";\
         __webHotApplyComponents();\
         const {{ mount: {local}, unmountAll: __webHotUnmountAll }} = createMounts({{ \
         mount: __webHotMount, tick: __webHotTick, unmount: __webHotUnmount }});\
         import.meta.hot.accept();import.meta.hot.dispose(__webHotUnmountAll);{after}"
    ))
}

#[cfg(test)]
mod tests;
