//! The short-lived children: `prepare`, the framework's build and Gradle, all below normal priority
//! when they run beside the developer's own IDE.

pub(crate) mod output;
pub(crate) mod process;
pub(crate) mod timing;
