//! How each generated method waits for Node, and what to use instead when it cannot.

pub(crate) mod table;
pub(crate) mod wait;

use crate::extensions::jvm::signature::JvmType;
use crate::extensions::shape::kotlin::kotlin_zero;
use crate::extensions::shape::{is_out_parameter, Shape, ShapeKind};
use crate::extensions::surface::member::SurfaceMember;
use table::{curated_policy, substitutes};
use wait::{MethodPolicy, Wait, WaitOverride, CANCELLABLE_TIMEOUT_MS, EDT_BOUNDED_TIMEOUT_MS};

/// Class names of the objects a method hands over to be told things while it runs.
const SINKS: [&str; 8] = [
    "Holder",
    "Sink",
    "Collector",
    "Registrar",
    "Consumer",
    "Processor",
    "Builder",
    "ResultSet",
];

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

/// Whether the method's work goes into one of its arguments, which is only good until the method returns.
fn fills_an_argument(member: &SurfaceMember<'_>) -> bool {
    member
        .parameters
        .iter()
        .enumerate()
        .any(|(index, jvm_type)| {
            let name = member
                .parameter_names
                .get(index)
                .map_or("", |name| name.as_ref());
            let is_sink = matches!(
                jvm_type,
                JvmType::Class { name, .. } if SINKS.iter().any(|sink| name.ends_with(sink))
            );
            is_sink || is_out_parameter(jvm_type, name)
        })
}

fn signature_wait(member: &SurfaceMember<'_>, shape: &Shape) -> Wait {
    if member.is_suspend {
        return Wait::Suspend;
    }
    let is_void = shape.kind == ShapeKind::Void;
    let is_told = is_void && !fills_an_argument(member);
    if is_told {
        Wait::Notify
    } else {
        Wait::Cancellable
    }
}

/// How one method waits for Node: what the extension's own `waits` says, then the policy table, then the signature
/// (`suspend` awaits, `void` notifies unless it fills an argument, anything else waits cancellably).
pub(crate) fn resolve_policy(
    member: &SurfaceMember<'_>,
    shape: &Shape,
    is_constant: bool,
    override_wait: Option<&WaitOverride>,
) -> MethodPolicy {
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
        .unwrap_or_else(|| kotlin_zero(shape))
        .to_owned();
    let is_waiting = wait != Wait::Notify && wait != Wait::Constant;
    let is_bounded = wait == Wait::EdtBounded || wait == Wait::Cached;
    let default_timeout = if is_bounded {
        EDT_BOUNDED_TIMEOUT_MS
    } else {
        CANCELLABLE_TIMEOUT_MS
    };
    MethodPolicy {
        wait,
        timeout_ms: override_wait
            .and_then(|given| given.timeout_ms)
            .or(curated.and_then(|policy| policy.timeout_ms))
            .unwrap_or(default_timeout),
        default_answer: is_waiting.then_some(default_answer),
    }
}
