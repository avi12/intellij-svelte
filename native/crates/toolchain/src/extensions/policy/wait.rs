//! How the generated class waits for Node, per method: the policies of
//! `docs/universal-plan.md` layer 4 and the numbers they use.

use serde::{Deserialize, Serialize};

/// What a generated method does when the platform calls it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub(crate) enum Wait {
    /// Returns at once; Node gets an event. For `void` methods.
    Notify,
    /// A `suspend` method: suspends until Node answers.
    Suspend,
    /// Waits for Node while checking the progress is not cancelled.
    #[serde(rename = "wait-cancellable")]
    Cancellable,
    /// Waits only as long as the UI thread can afford, then answers with the default.
    #[serde(rename = "wait-edt-bounded")]
    EdtBounded,
    /// Answers from the last answer of Node, and asks again in the background.
    Cached,
    /// Answered at build time from a value in the extension file.
    Constant,
    /// Cannot be answered from TypeScript: the build says what to use instead.
    Unsupported,
}

/// The default wait of `wait-cancellable`, in milliseconds.
pub(crate) const CANCELLABLE_TIMEOUT_MS: f64 = 5000.0;
/// The default wait of `wait-edt-bounded` (and of `cached`), in milliseconds.
pub(crate) const EDT_BOUNDED_TIMEOUT_MS: f64 = 50.0;

/// What the policy table says about one method; `default_answer` is Kotlin source.
#[derive(Debug, Clone, Copy)]
pub(crate) struct CuratedPolicy {
    pub(crate) wait: Wait,
    pub(crate) timeout_ms: Option<f64>,
    pub(crate) default_answer: Option<&'static str>,
}

/// What an extension's `waits` option may say about one method.
#[derive(Debug, Clone, Copy, Default, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct WaitOverride {
    pub(crate) wait: Option<Wait>,
    pub(crate) timeout_ms: Option<f64>,
}

/// The policy a method ends up with.
#[derive(Debug, Clone, PartialEq)]
pub(crate) struct MethodPolicy {
    pub(crate) wait: Wait,
    pub(crate) timeout_ms: f64,
    /// Kotlin source; absent for a method that needs none (`notify`, a constant).
    pub(crate) default_answer: Option<String>,
}
