//! Keeps the app on the last build the running host can talk to: while the IDE runs a host that
//! cannot take a change of the wire (the version or the shape of the messages), the app's updates
//! wait, and they apply as one once the IDE runs the new host.

use std::fs;

use crate::contract::HELD_APP_FILE;
use crate::host::failure::{Cause, Failure};
use crate::host::snapshot::Host;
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

/// Whether the app must wait: a held build whose wire the running host does not speak.
pub(super) fn must_hold(pending: Option<&Failure>, wire: &[String]) -> bool {
    !wire.is_empty() && pending.is_some_and(|failure| failure.cause() == Cause::Held)
}

impl Session<'_> {
    fn held_file(&self) -> std::path::PathBuf {
        self.report.out_directory.join(HELD_APP_FILE)
    }

    /// Holds the app's updates while a held build changed the wire, and lets them go otherwise;
    /// says so once, as the state changes.
    pub(super) fn sync_hold(&mut self, wire: &[String]) {
        let file = self.held_file();
        let is_held = file.exists();
        let must = must_hold(self.said_pending.as_ref(), wire);
        let is_settled = must == is_held;
        if is_settled {
            return;
        }
        if !must {
            self.release_hold();
            return;
        }
        let said = format!(
            "The IDE's host cannot take the change of {}: the app stays on the last build the host speaks, \
             and runs the new one once you restart the IDE",
            wire.join(", ")
        );
        match fs::write(&file, wire.join("\n")) {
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
    use crate::session::hold::{is_wire_file, must_hold, wire_changes};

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
    fn the_app_waits_only_for_a_held_build_with_a_wire_change() {
        let held = Failure::new(Reason::ClassesHeld, "");
        let broken = Failure::new(Reason::ApplyFailed, "");
        let wire = [MESSAGE_TYPE.to_owned()];
        assert!(must_hold(Some(&held), &wire));
        assert!(!must_hold(Some(&held), &[]));
        assert!(!must_hold(Some(&broken), &wire));
        assert!(!must_hold(None, &wire));
    }

    #[test]
    fn a_protocol_bump_with_a_held_host_holds_the_app_and_says_which_step() {
        const BUMPED: u64 = 2;
        let running = host(&[(MESSAGE_TYPE, 1)]);
        let after = host(&[(MESSAGE_TYPE, BUMPED)]);
        let held = Failure::new(
            Reason::ClassesHeld,
            "p.A: removes field x
  p.B: changes its shape",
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
