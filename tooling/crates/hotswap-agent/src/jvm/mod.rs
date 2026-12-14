//! The running JVM: the environments `Agent_OnLoad` was given, and the one way a swap reaches it.

mod jni;
mod jvmti;
mod target;

use std::path::Path;
use std::sync::Mutex;

use jni_sys::JavaVM;

use crate::classes::{Built, Running};
use crate::swap::{self, Failure, Swapped};
pub(crate) use jvmti::Jvmti;

/// The JVM the agent was loaded into.
pub(crate) struct Jvm {
    java_vm: *mut JavaVM,
    jvmti: Jvmti,
    /// Whether the JVM gave class redefinition at load.
    can_redefine: bool,
    /// `java.java_vm.version`, for the refusal when it cannot redefine.
    version: String,
    /// Swaps take turns: the JVM never runs two redefinitions at once, and two plugins of the test
    /// IDE never define into loaders at the same time.
    turn: Mutex<()>,
}

// SAFETY: the JavaVM pointer is valid for the life of the process and its invocation functions may
// be called from any thread; every other call is made by a thread `Jni::attach` attached.
unsafe impl Send for Jvm {}
// SAFETY: as for `Send`; the only mutable state is behind `turn`.
unsafe impl Sync for Jvm {}

impl Jvm {
    pub(crate) fn new(java_vm: *mut JavaVM, jvmti: Jvmti) -> Self {
        Self {
            java_vm,
            jvmti,
            can_redefine: jvmti.add_redefinition(),
            version: jvmti
                .system_property("java.java_vm.version")
                .unwrap_or_default(),
            turn: Mutex::new(()),
        }
    }

    /// Swaps a build into the plugin in a folder, from the calling watcher's thread.
    pub(crate) fn swap(
        &self,
        plugin_folder: Option<&Path>,
        running: &Running,
        built: &Built,
    ) -> Result<Swapped, Failure> {
        // A swap that failed midway left nothing the next one relies on: the turn is taken anyway
        let _turn = self
            .turn
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner);
        let jni = jni::Jni::attach(self.java_vm).map_err(Failure::of_jvm)?;
        jni.push_frame().map_err(Failure::of_jvm)?;
        let mut target = target::Plugin::new(self, jni, plugin_folder);
        let swapped = swap::swap(&mut target, running, built);
        jni.pop_frame();
        swapped
    }
}
