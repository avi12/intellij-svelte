//! What the running IDE needs after the host project changed.

use std::collections::BTreeSet;
use std::path::Path;

use crate::contract::{LSP_FOLDER, PLUGIN_XML_FILE, RESOURCES, TEXTMATE_FOLDER, USER_CODE_FOLDER};
use crate::host::descriptor::{changed_identity, restart_reason, without_dependencies};
use crate::host::snapshot::{is_applied_script, Host};

/// The languages a source set's folder holds code in.
const CODE_LANGUAGES: [&str; 2] = ["kotlin", "java"];
/// What no running plugin holds: the tests.
const INERT_FOLDERS: [&str; 2] = ["src/test/", "src/testFixtures/"];
/// The build's settings and script, and the scripts it applies (`gradle/*.gradle.kts`): what they change for a development run is how its classes
/// compile, so the rebuilt ones are swapped in.
const COMPILE_SETTINGS: [&str; 2] = ["gradle.properties", "build.gradle.kts"];
/// A theme and its colour scheme, which a running host reads again by itself.
const LIVE_FILES: [(&str, &str); 2] = [
    ("src/main/resources/themes/", ".theme.json"),
    ("src/main/resources/colorSchemes/", ".xml"),
];
/// The jar's descriptors: plugin.xml and an optional dependency's.
const DESCRIPTOR_FOLDER: &str = "src/main/resources/META-INF/";

#[derive(Debug, PartialEq, Eq)]
pub(crate) enum Action {
    /// Nothing the IDE runs changed.
    None,
    /// Only theme files changed: the host applies them on screen.
    Live,
    /// Only the plugin's own Java code or libraries changed: preparing built them, and the host loads
    /// them anew from its next call.
    UserCode,
    /// The running host registers, disposes or reads the files again from disk.
    Apply,
    /// The host's classes are swapped into the running plugin; `is_applied` says files apply too.
    Swap { is_applied: bool },
    /// The running plugin reads some of it only as it loads: what can apply or swap does, and the
    /// rest waits for the developer.
    Pending,
    /// The IDE cannot take all of the change without a restart.
    Restart { reason: String },
}

#[derive(Debug)]
pub(crate) struct Plan {
    pub(crate) action: Action,
    pub(crate) changed: Vec<String>,
    /// The files that neither apply live nor swap.
    pub(crate) forced_by: Vec<String>,
    /// The parts of the plugin's identity the IDE keeps showing as they were.
    pub(crate) stale_identity: Vec<&'static str>,
    /// The folders outside `src/<set>/kotlin` and `java` that the build compiles.
    pub(crate) code_folders: Vec<String>,
}

impl Action {
    /// Whether the running IDE takes the change without a build, which leaves the plugin it
    /// installed as it was: a new file, such as an icon's `_dark` partner, is not in its jar.
    pub(crate) fn leaves_install_behind(&self) -> bool {
        matches!(self, Self::Live | Self::UserCode | Self::Apply)
    }
}

impl Plan {
    /// The plan for an IDE that restarted: the host as built is swapped in, whatever it was before.
    pub(crate) fn resync() -> Self {
        Self {
            action: Action::Swap { is_applied: false },
            changed: vec!["build.gradle.kts".to_owned()],
            forced_by: Vec::new(),
            stale_identity: Vec::new(),
            code_folders: Vec::new(),
        }
    }

    pub(crate) fn has_code(&self) -> bool {
        self.changed
            .iter()
            .any(|file| is_code_file(file, &self.code_folders))
    }

    /// The changed files a running host applies when told to.
    pub(crate) fn applied(&self) -> Vec<String> {
        self.changed
            .iter()
            .filter(|file| is_applied_file(file) && !self.forced_by.contains(file))
            .cloned()
            .collect()
    }
}

fn is_code_file(file: &str, code_folders: &[String]) -> bool {
    let is_built_folder = code_folders.iter().any(|folder| {
        file.strip_prefix(folder.as_str())
            .is_some_and(|rest| rest.starts_with('/'))
    });
    COMPILE_SETTINGS.contains(&file)
        || is_applied_script(file)
        || is_source_set_file(file)
        || is_built_folder
}

/// A file of a source set of the host: `src/<set>/kotlin/` or `src/<set>/java/`, whatever the set
/// is called, since `host/build.gradle.kts` adds `css`, `jcef`, `terminal` and the like by what the
/// build declares. The tests are the one set no running plugin holds.
fn is_source_set_file(file: &str) -> bool {
    let mut parts = file.split('/');
    let (Some("src"), Some(set), Some(language), Some(_)) =
        (parts.next(), parts.next(), parts.next(), parts.next())
    else {
        return false;
    };
    CODE_LANGUAGES.contains(&language) && !INERT_FOLDERS.contains(&format!("src/{set}/").as_str())
}

fn is_applied_file(file: &str) -> bool {
    [RESOURCES, TEXTMATE_FOLDER, LSP_FOLDER]
        .iter()
        .any(|folder| {
            file.strip_prefix(folder)
                .is_some_and(|rest| rest.starts_with('/'))
        })
}

fn is_live_file(file: &str) -> bool {
    LIVE_FILES.iter().any(|(folder, suffix)| {
        file.strip_prefix(folder)
            .is_some_and(|name| !name.contains('/') && name.ends_with(suffix))
    })
}

/// The plugin's Java code, which the host loads apart from its own classes: preparing already built it.
fn is_user_code(file: &str) -> bool {
    file.strip_prefix(USER_CODE_FOLDER)
        .is_some_and(|rest| rest.starts_with('/'))
}

fn is_descriptor(file: &str) -> bool {
    file.strip_prefix(DESCRIPTOR_FOLDER).is_some_and(|name| {
        !name.contains('/')
            && Path::new(name)
                .extension()
                .is_some_and(|found| found == "xml")
    })
}

fn changed_files(before: &Host, after: &Host) -> Vec<String> {
    let paths: BTreeSet<&String> = before
        .snapshot
        .keys()
        .chain(after.snapshot.keys())
        .collect();
    paths
        .into_iter()
        .filter(|file| before.snapshot.get(*file) != after.snapshot.get(*file))
        .filter(|file| !INERT_FOLDERS.iter().any(|folder| file.starts_with(folder)))
        .cloned()
        .collect()
}

/// A change of the host project that neither applies nor swaps whole.
struct Forced<'a> {
    changed: &'a [String],
    files: &'a [String],
    can_apply: bool,
}

/// Why such a change takes a restart, if it does.
fn restart_because(
    before: &Host,
    after: &Host,
    forced: &Forced<'_>,
    is_non_dynamic: &dyn Fn(&str) -> bool,
) -> Option<String> {
    let Forced {
        changed,
        files: forced_by,
        can_apply,
    } = *forced;
    let descriptor_file = format!("{RESOURCES}/{PLUGIN_XML_FILE}");
    // A sandbox's jar depends optionally on every plugin with points, so a new dependency is
    // linked already
    let declared = changed.contains(&descriptor_file).then(|| {
        restart_reason(
            &before.descriptor,
            &after.descriptor,
            is_non_dynamic,
            can_apply,
        )
    });
    if let Some(reason) = declared.flatten() {
        return Some(reason);
    }
    let mut stale: Vec<&str> = forced_by
        .iter()
        .map(String::as_str)
        .filter(|file| is_descriptor(file))
        .collect();
    // A reload keeps what the jar's descriptor said at start
    let is_jar_descriptor_stale = can_apply
        && without_dependencies(&before.descriptor) != without_dependencies(&after.descriptor);
    if is_jar_descriptor_stale {
        stale.push(&descriptor_file);
    }
    (!stale.is_empty()).then(|| {
        format!(
            "{} changed, and the IDE reloads a plugin only from the descriptor it read at start",
            stale.join(", ")
        )
    })
}

/// Compares two states of the host project. `can_apply` says a host that applies contributions live
/// runs.
pub(crate) fn plan(
    before: &Host,
    after: &Host,
    is_non_dynamic: &dyn Fn(&str) -> bool,
    can_apply: bool,
) -> Plan {
    let changed = changed_files(before, after);
    let code_folders: Vec<String> = before
        .code_folders
        .iter()
        .chain(&after.code_folders)
        .cloned()
        .collect();
    let made = |action, forced_by| Plan {
        code_folders: code_folders.clone(),
        action,
        changed: changed.clone(),
        forced_by,
        stale_identity: changed_identity(&before.descriptor, &after.descriptor),
    };
    if changed.is_empty() {
        return made(Action::None, Vec::new());
    }
    // The host applies theme files by itself, so they never stand in the way of a swap
    let rest: Vec<&String> = changed
        .iter()
        .filter(|file| !is_live_file(file) && !is_user_code(file))
        .collect();
    if rest.is_empty() {
        let has_user_code = changed.iter().any(|file| is_user_code(file));
        let action = if has_user_code {
            Action::UserCode
        } else {
            Action::Live
        };
        return made(action, Vec::new());
    }
    let (applied, unapplied): (Vec<&String>, Vec<&String>) = rest
        .into_iter()
        .partition(|file| can_apply && is_applied_file(file));
    if unapplied.is_empty() {
        return made(Action::Apply, Vec::new());
    }
    if unapplied
        .iter()
        .all(|file| is_code_file(file, &code_folders))
    {
        let is_applied = !applied.is_empty();
        return made(Action::Swap { is_applied }, Vec::new());
    }
    // What neither applies live nor swaps: the host reads it only as the plugin loads
    let forced_by: Vec<String> = unapplied
        .into_iter()
        .filter(|file| !is_code_file(file, &code_folders))
        .cloned()
        .collect();
    let forced = Forced {
        changed: &changed,
        files: &forced_by,
        can_apply,
    };
    let reason = restart_because(before, after, &forced, is_non_dynamic);
    let action = reason.map_or(Action::Pending, |reason| Action::Restart { reason });
    made(action, forced_by)
}

/// As `plan`, for an IDE that may run something between `running` and `after`: `partial` is the
/// host a swap brought only some classes of. A change back to `running` then still has classes to
/// swap, so it is planned from what was attempted.
pub(crate) fn plan_for_ide(
    running: &Host,
    partial: Option<&Host>,
    after: &Host,
    is_non_dynamic: &dyn Fn(&str) -> bool,
    can_apply: bool,
) -> Plan {
    let found = plan(running, after, is_non_dynamic, can_apply);
    match partial {
        Some(partial) if found.action == Action::None => {
            plan(partial, after, is_non_dynamic, can_apply)
        }
        _ => found,
    }
}

#[cfg(test)]
mod tests;
