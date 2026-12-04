//! How each generated method waits for Node, and what to use instead when it cannot.

pub(crate) mod table;
pub(crate) mod wait;

use crate::extensions::shape::kotlin::kotlin_zero;
use crate::extensions::shape::{Shape, ShapeKind};
use crate::extensions::surface::member::SurfaceMember;
use table::{curated_policy, substitutes};
use wait::{MethodPolicy, Wait, WaitOverride, CANCELLABLE_TIMEOUT_MS, EDT_BOUNDED_TIMEOUT_MS};

const BRIDGE_SUBSTITUTE: &str =
    "a curated adapter of the catalog, or the bridge (`intellij-svelte/bridge`) which hands IDE objects over by handle";

/// What to use instead of answering `name` of `base_type` from TypeScript, from the rules that read the base type,
/// the method's name and the reason it cannot be answered.
pub(crate) fn substitute_for(base_type: &str, name: &str, reason: &str) -> &'static str {
    substitutes()
        .find(|rule| {
            [base_type, name, reason]
                .iter()
                .any(|text| rule.matches(text))
        })
        .map_or(BRIDGE_SUBSTITUTE, |rule| rule.substitute)
}

fn signature_wait(member: &SurfaceMember<'_>, shape: &Shape) -> Wait {
    if member.is_suspend {
        return Wait::Suspend;
    }
    let is_void = shape.kind == ShapeKind::Void;
    if is_void {
        Wait::Notify
    } else {
        Wait::Cancellable
    }
}

/// How one method waits for Node: the policy table first, then the signature (`suspend` awaits, `void` notifies,
/// anything else waits cancellably), then what the extension's own `waits` says; the reason when the method cannot
/// be answered (an enum answer has no default to fall back on).
pub(crate) fn resolve_policy(
    member: &SurfaceMember<'_>,
    shape: &Shape,
    is_constant: bool,
    override_wait: Option<&WaitOverride>,
) -> Result<MethodPolicy, String> {
    let curated = curated_policy(member.owner, member.name);
    let wait = if is_constant {
        Wait::Constant
    } else {
        override_wait
            .and_then(|given| given.wait)
            .or(curated.map(|policy| policy.wait))
            .unwrap_or_else(|| signature_wait(member, shape))
    };
    let default_answer = curated
        .and_then(|policy| policy.default_answer)
        .map(str::to_owned)
        .or_else(|| kotlin_zero(shape).map(str::to_owned));
    let is_waiting = wait != Wait::Notify && wait != Wait::Constant;
    let is_missing_default = is_waiting && default_answer.is_none();
    if is_missing_default {
        return Err(format!(
            "its {} answer has no default for when Node does not answer in time",
            shape.kind.as_str()
        ));
    }
    let is_bounded = wait == Wait::EdtBounded || wait == Wait::Cached;
    let default_timeout = if is_bounded {
        EDT_BOUNDED_TIMEOUT_MS
    } else {
        CANCELLABLE_TIMEOUT_MS
    };
    Ok(MethodPolicy {
        wait,
        timeout_ms: override_wait
            .and_then(|given| given.timeout_ms)
            .or(curated.and_then(|policy| policy.timeout_ms))
            .unwrap_or(default_timeout),
        default_answer: if is_waiting { default_answer } else { None },
    })
}
