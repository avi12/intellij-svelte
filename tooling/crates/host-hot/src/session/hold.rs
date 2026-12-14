//! Keeps the app on the last build the running host can talk to: while the IDE has not taken a
//! change of the wire (the version or the shape of the messages), because the host still builds,
//! does not compile or holds classes, the app's updates wait, and they apply as one once the IDE
//! runs the new host.

use std::fs;

use crate::contract::{HELD_APP_FILE, HOST_SEEN_FILE};
use crate::host::failure::Failure;
use crate::host::snapshot::Host;
use crate::session::status::host_protocol;
use crate::session::Session;

/// The host's files that spell the wire: its messages, field names, tags and style keys.
fn is_wire_file(file: &str) -> bool {
    file.contains("/wire/")
        || file.ends_with("/ui/Tag.kt")
        || file.ends_with("/ui/style/StyleKey.kt")
}

/// The wire files that differ between what the IDE runs and a build.
pub(super) fn wire_changes(running: &Host, after: &Host) -> Vec<String> {
    let files = running.snapshot.keys().chain(after.snapshot.keys());
    let mut changed: Vec<String> = files
        .filter(|file| is_wire_file(file))
        .filter(|file| running.snapshot.get(*file) != after.snapshot.get(*file))
        .cloned()
        .collect();
    changed.sort();
    changed.dedup();
    changed
}

/// Whether a held class (dotted, as the swap names it) is one of the wire.
fn is_wire_class(class: &str) -> bool {
    let outer = class.split('$').next().unwrap_or(class);
    is_wire_file(&format!("/{}.kt", outer.replace('.', "/")))
}

/// Whether the host the IDE runs speaks the build's wire after an attempt that ended in
/// `pending`. A swap that landed most classes (`ClassesHeld`) took the wire with them unless a
/// wire class itself waits; any other failure took nothing.
pub(super) fn is_wire_in(pending: Option<&Failure>) -> bool {
    let Some(failure) = pending else {
        return true;
    };
    failure.is_partial() && !failure.held_classes().into_iter().any(is_wire_class)
}

/// Whether the wire change is still out of the running host after an attempt.
pub(super) fn is_wire_waiting(pending: Option<&Failure>, wire: &[String]) -> bool {
    !wire.is_empty() && pending.is_some() && !is_wire_in(pending)
}

/// Whether the app must wait after an attempt: a wire change the IDE did not take, whatever kept
/// it out (a compile error, held classes of the wire, a silent host). The old app and host keep
/// running as a pair. Classes that wait without being the wire are a note, never a reason.
pub(super) fn must_hold(pending: Option<&Failure>, wire: &[String]) -> bool {
    is_wire_waiting(pending, wire)
}

impl Session<'_> {
    fn held_file(&self) -> std::path::PathBuf {
        self.report.out_directory.join(HELD_APP_FILE)
    }

    /// Holds the app's updates while the host that speaks a changed wire builds and swaps in, so
    /// no app speaks it to the host that still runs.
    pub(super) fn hold_while_building(&self, wire: &[String]) {
        let pending = self.said_pending.as_ref();
        // What an earlier swap left waiting, without the wire, no longer keeps the app out
        let is_taken = pending.is_some() && !is_wire_waiting(pending, wire);
        let is_needed = !wire.is_empty() && !is_taken && !self.held_file().exists();
        if !is_needed {
            return;
        }
        self.hold(
            wire,
            &format!(
                "The host's wire changed ({}): the app's updates wait until the IDE runs the new host",
                wire.join(", ")
            ),
        );
    }

    /// After an attempt, holds the app's updates while the wire change did not get in, and lets
    /// them go otherwise; says so as it holds.
    pub(super) fn sync_hold(&mut self, wire: &[String]) {
        self.sync_running_protocol();
        let pending = self.said_pending.as_ref();
        if !must_hold(pending, wire) {
            if let Some(failure) = pending.filter(|failure| failure.is_partial()) {
                let waiting = failure.held_classes().len();
                println!(
                    "Note: {waiting} classes wait for the IDE's next start; the wire is in the running host, so the app starts"
                );
            }
            self.release_hold();
            return;
        }
        let why = pending.map_or_default(Failure::summary);
        self.hold(
            wire,
            &format!(
                "The IDE's host did not take the change of {} ({why}): the old app keeps running \
                 with it, and the new one starts once the host is swapped in",
                wire.join(", ")
            ),
        );
    }

    /// Tells the app which protocol the IDE's host speaks: the build's once its wire is in, and
    /// otherwise what it was, so no app that the host would refuse starts.
    pub(super) fn sync_running_protocol(&mut self) {
        if is_wire_in(self.said_pending.as_ref()) {
            self.running_protocol = host_protocol(&self.report.host_directory);
        }
    }

    /// The version the host answered a refused app with since the last swap, which the app wrote.
    fn host_seen_file(&self) -> std::path::PathBuf {
        // Beside the status file, where the app finds `dev`'s own folder
        self.report.out_directory.join("dev").join(HOST_SEEN_FILE)
    }

    pub(super) fn host_seen(&self) -> Option<String> {
        let text = fs::read_to_string(self.host_seen_file()).ok()?;
        let seen = text.trim();
        (!seen.is_empty()).then(|| seen.to_owned())
    }

    /// Forgets what the host answered: the swap may have changed it, and the next app says.
    pub(super) fn forget_host_seen(&self) {
        // There may be none
        let _ = fs::remove_file(self.host_seen_file());
    }

    fn hold(&self, wire: &[String], said: &str) {
        match fs::write(self.held_file(), wire.join("\n")) {
            Ok(()) => println!("{said}"),
            Err(error) => eprintln!("The app could not be held ({error}): it may speak a protocol the IDE's host does not"),
        }
    }

    /// Lets the app's waiting updates apply.
    pub(super) fn release_hold(&self) {
        let file = self.held_file();
        let is_released = file.exists() && fs::remove_file(&file).is_ok();
        if is_released {
            println!("The app applies the updates it held");
        }
    }
}

#[cfg(test)]
mod tests {
    use crate::host::failure::{Failure, Reason};
    use crate::host::snapshot::Host;
    use crate::session::hold::{is_wire_file, is_wire_in, must_hold, wire_changes};

    fn host(files: &[(&str, u64)]) -> Host {
        Host {
            snapshot: files
                .iter()
                .map(|(file, hash)| ((*file).to_owned(), *hash))
                .collect(),
            ..Host::default()
        }
    }

    const MESSAGE_TYPE: &str = "src/main/kotlin/com/a/wire/MessageType.kt";

    #[test]
    fn only_the_wire_files_count() {
        assert!(is_wire_file(MESSAGE_TYPE));
        assert!(is_wire_file("src/main/kotlin/com/a/ui/Tag.kt"));
        assert!(is_wire_file("src/main/kotlin/com/a/ui/style/StyleKey.kt"));
        assert!(!is_wire_file("src/main/kotlin/com/a/process/HostRoutes.kt"));
    }

    #[test]
    fn a_changed_added_or_removed_wire_file_is_a_wire_change() {
        let running = host(&[(MESSAGE_TYPE, 1), ("src/main/kotlin/com/a/X.kt", 1)]);
        let same = host(&[(MESSAGE_TYPE, 1), ("src/main/kotlin/com/a/X.kt", 2)]);
        assert_eq!(wire_changes(&running, &same), Vec::<String>::new());
        assert_eq!(
            wire_changes(&running, &host(&[(MESSAGE_TYPE, 2)])),
            [MESSAGE_TYPE]
        );
        assert_eq!(wire_changes(&running, &host(&[])), [MESSAGE_TYPE]);
    }

    #[test]
    fn the_app_waits_for_a_wire_change_the_ide_did_not_take() {
        let held = Failure::new(Reason::ClassesHeld, "  com.a.wire.MessageType: reshaped");
        let broken = Failure::new(Reason::ApplyFailed, "");
        let not_compiling = Failure::new(Reason::HostBuildFailed, "e: Foo.kt:57:3 unresolved");
        let wire = [MESSAGE_TYPE.to_owned()];
        assert!(must_hold(Some(&held), &wire));
        assert!(!must_hold(Some(&held), &[]));
        assert!(must_hold(Some(&broken), &wire));
        // A host that does not compile keeps the old app and host running as a pair
        assert!(must_hold(Some(&not_compiling), &wire));
        // Swapped in: nothing waits
        assert!(!must_hold(None, &wire));
    }

    #[test]
    fn a_partial_swap_that_took_the_wire_releases_the_app() {
        let wire = [MESSAGE_TYPE.to_owned()];
        let search = Failure::new(
            Reason::ClassesHeld,
            "  com.a.search.HostSearchItem: needs SeItem
  com.a.search.HostSearchTab: needs SeTabFactory",
        );
        assert!(!must_hold(Some(&search), &wire));
    }

    #[test]
    fn the_running_host_speaks_the_build_once_its_wire_is_in() {
        let search = Failure::new(Reason::ClassesHeld, "  com.a.search.HostSearchTab: x");
        let wire = Failure::new(Reason::ClassesHeld, "  com.a.wire.MessageType: x");
        let failed = Failure::new(Reason::RedefinitionFailed, "x");
        assert!(is_wire_in(None));
        assert!(is_wire_in(Some(&search)));
        assert!(!is_wire_in(Some(&wire)));
        assert!(!is_wire_in(Some(&failed)));
    }

    #[test]
    fn a_partial_swap_that_holds_a_wire_class_keeps_the_app_out() {
        let wire = [MESSAGE_TYPE.to_owned()];
        let nested = Failure::new(
            Reason::ClassesHeld,
            "  com.a.search.HostSearchTab: x
  com.a.wire.MessageType$Companion: x",
        );
        let tag = Failure::new(Reason::ClassesHeld, "  com.a.ui.Tag: x");
        assert!(must_hold(Some(&nested), &wire));
        assert!(must_hold(Some(&tag), &wire));
    }

    #[test]
    fn a_failure_that_lands_nothing_keeps_the_app_out_even_when_it_names_classes() {
        let wire = [MESSAGE_TYPE.to_owned()];
        let refused = Failure::new(
            Reason::RedefinitionFailed,
            "could not define [\"com/a/search/HostSearchItem\"], each missing a class: {}",
        );
        assert!(must_hold(Some(&refused), &wire));
        assert_eq!(
            refused.refused_at_define().into_iter().collect::<Vec<_>>(),
            ["com/a/search/HostSearchItem"]
        );
    }

    #[test]
    fn a_protocol_bump_with_a_held_host_holds_the_app_and_says_which_step() {
        const BUMPED: u64 = 2;
        let running = host(&[(MESSAGE_TYPE, 1)]);
        let after = host(&[(MESSAGE_TYPE, BUMPED)]);
        let held = Failure::new(
            Reason::ClassesHeld,
            "  p.A: removes field x
  com.a.wire.MessageType: changes its shape",
        );
        let wire = wire_changes(&running, &after);
        // The app batch waits: no app starts speaking the new protocol to the host that runs
        assert!(must_hold(Some(&held), &wire));
        // The pending text names what is blocked, not only that something is
        let said = held.summary();
        assert!(
            said.contains("cannot be swapped into a running IDE"),
            "{said}"
        );
        assert!(said.contains("p.A: removes field x"), "{said}");
    }
}
