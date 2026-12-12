use crate::host::failure::Reason;
use crate::host::plan::{Action, Plan};
use crate::session::deploy::*;

fn plan(action: Action) -> Plan {
    Plan {
        action,
        changed: vec!["build.gradle.kts".to_owned()],
        forced_by: vec!["build.gradle.kts".to_owned()],
        stale_identity: Vec::new(),
        code_folders: Vec::new(),
    }
}

fn reason(plan: &Plan) -> Option<Reason> {
    blocked_by(plan).map(|failure| failure.reason)
}

#[test]
fn what_is_read_only_at_load_is_pending_and_never_swapped() {
    let build = plan(Action::Pending);
    assert_eq!(reason(&build), Some(Reason::BuildSettingsChanged));
    let restart = Action::Restart {
        reason: "x".to_owned(),
    };
    assert_eq!(reason(&plan(restart)), Some(Reason::DescriptorChanged));
}

#[test]
fn code_that_comes_with_a_new_dependency_swaps() {
    assert_eq!(reason(&plan(Action::Swap { is_applied: true })), None);
}
