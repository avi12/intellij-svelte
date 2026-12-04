use crate::host::failure::Reason;
use crate::host::plan::{Action, Plan};
use crate::session::deploy::*;

fn plan(action: Action, has_new_dependencies: bool) -> Plan {
    Plan {
        action,
        changed: vec!["build.gradle.kts".to_owned()],
        forced_by: vec!["build.gradle.kts".to_owned()],
        has_new_dependencies,
        stale_identity: Vec::new(),
    }
}

fn reason(plan: &Plan, is_attached: bool) -> Option<Reason> {
    blocked_by(plan, is_attached).map(|failure| failure.reason)
}

#[test]
fn what_is_read_only_at_load_is_pending_and_never_swapped() {
    let build = plan(Action::Pending, false);
    assert_eq!(reason(&build, false), Some(Reason::BuildSettingsChanged));
    let restart = Action::Restart {
        reason: "x".to_owned(),
    };
    assert_eq!(
        reason(&plan(restart, false), true),
        Some(Reason::DescriptorChanged)
    );
}

#[test]
fn new_dependencies_block_an_attached_ide_alone() {
    let swap = plan(Action::Swap { is_applied: false }, true);
    assert_eq!(reason(&swap, true), Some(Reason::NewDependencies));
    assert_eq!(reason(&swap, false), None);
}
