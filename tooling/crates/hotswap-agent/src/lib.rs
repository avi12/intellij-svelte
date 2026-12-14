//! The hot-swap agent of a development run: a JVM Tool Interface agent the sandbox IDE is started
//! with (`-agentpath:<library>=<exchange folders>`, one folder per plugin that shares the IDE, as a path list), which swaps a plugin's rebuilt classes into the
//! running JVM, so the IDE never unloads the plugin. It opens no port: it only reads the jar `dev`
//! leaves in the exchange folder, and answers in a file beside it ([`exchange`]).
//!
//! In the test IDE (`intellij.svelte.testIde`) it also holds `ide.lock` of that folder while the
//! IDE runs, and watches the exchange folder of every plugin that joins later. The frontend of
//! split mode is started with `follow:<exchange>` and follows the backend's folder.
//!
//! Only method bodies change in a loaded class: a reshaped one arrives under a new name
//! (`jvm/classes/hold.rs`). The JVM is never started with enhanced class redefinition, which has
//! crashed the IDE.
//!
//! Concurrency: each exchange folder is watched by one thread, which alone owns that folder's
//! memory of what runs; swaps take turns behind one lock (`jvm::Jvm`), on threads attached to the
//! JVM; jar entries are read and digested in parallel.

mod classes;
pub mod exchange;
mod follower;
mod jvm;
mod locks;
mod references;
mod swap;
mod wake;
mod watch;

use std::ffi::{c_char, c_void, CStr, OsStr};
use std::path::PathBuf;
use std::sync::Arc;

use jni_sys::{jint, JavaVM, JNI_OK};
use tool_folders::exchanges_of;

use crate::exchange::{FAILED_FILE, FOLLOW_PREFIX};
use crate::jvm::{Jvm, Jvmti};

/// Says on the IDE's error stream what went wrong, as the agent cannot throw into the JVM.
fn report(what: &str) {
    eprintln!("intellij-svelte hotswap: {what}");
}

fn start(java_vm: *mut JavaVM, argument: &str) -> Result<(), String> {
    let jvmti = Jvmti::from_vm(java_vm).ok_or("no JVM Tool Interface environment")?;
    let jvm = Arc::new(Jvm::new(java_vm, jvmti));
    let folders = match argument.strip_prefix(FOLLOW_PREFIX) {
        Some(source) => {
            let plugins = jvmti
                .system_property("idea.plugins.path")
                .map(PathBuf::from);
            let own = follower::follow(PathBuf::from(source), plugins)
                .map_err(|error| error.to_string())?;
            vec![own]
        }
        None => exchanges_of(OsStr::new(argument)),
    };
    let test_ide = jvmti
        .system_property("intellij.svelte.testIde")
        .map(PathBuf::from);
    watch::start(folders, test_ide, jvm).map_err(|error| error.to_string())
}

/// Where the JVM starts the agent, before any class loads. Nothing that fails here stops the JVM:
/// the agent says why on the error stream and in the exchange folder's `failed.txt`.
///
/// # Safety
/// Called by the JVM alone, with its `JavaVM` and the options after `=` in `-agentpath`.
#[no_mangle]
pub unsafe extern "system" fn Agent_OnLoad(
    java_vm: *mut JavaVM,
    options: *mut c_char,
    _reserved: *mut c_void,
) -> jint {
    let argument = if options.is_null() {
        String::new()
    } else {
        // SAFETY: the JVM passes the options as a string that ends with a zero.
        unsafe { CStr::from_ptr(options) }
            .to_string_lossy()
            .into_owned()
    };
    if let Err(error) = start(java_vm, &argument) {
        report(&format!("did not start: {error}"));
        for folder in exchanges_of(OsStr::new(&argument)) {
            if let Err(unwritten) = std::fs::write(folder.join(FAILED_FILE), &error) {
                report(&unwritten.to_string());
            }
        }
    }
    JNI_OK
}
