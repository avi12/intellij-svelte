//! The IDE and the Java found on the developer's machine.

use napi::Result;
use napi_derive::napi;
use toolchain::environment;

use crate::answer::answer;

/// `{ flag?, variable, machine }` to the IDE.
#[napi]
pub fn resolve_ide_home(input: String) -> Result<String> {
    answer(environment::resolve_ide_home_json(&input))
}

/// `{ ideHome, machine }` to the plugins folder.
#[napi]
pub fn user_plugins_folder(input: String) -> Result<String> {
    answer(environment::user_plugins_folder_json(&input))
}

/// `{ ideHome, machine, pluginsFolder, agent }` to the IDE's VM options with the hot-swap agent.
#[napi]
pub fn hotswap_vm_options(input: String) -> Result<String> {
    answer(environment::hotswap_vm_options_json(&input))
}

/// `{ ideHome, machine }` to the test IDE's folder.
#[napi]
pub fn test_ide_folder(input: String) -> Result<String> {
    answer(environment::test_ide_folder_json(&input))
}

/// A Java's folder to its major release, or `null`.
#[napi]
pub fn java_release(input: String) -> Result<String> {
    answer(environment::java_release_json(&input))
}

/// `{ javaHome?, ideHome? }` to the folder to set as `JAVA_HOME`, or `null`.
#[napi]
pub fn gradle_java_home(input: String) -> Result<String> {
    answer(environment::gradle_java_home_json(&input))
}
