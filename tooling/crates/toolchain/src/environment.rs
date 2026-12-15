//! What the build finds on the developer's machine: the IDE to build against, its user folders, the
//! test IDE, the VM options it starts with, and the Java that Gradle runs on.

mod ide_fetch;
mod ide_home;
mod ide_plugins;
mod java_home;
mod machine;
mod test_ide;
mod vm_options;

pub use ide_home::resolve_ide_home_json;
pub use ide_plugins::user_plugins_folder_json;
pub use java_home::{gradle_java_home, gradle_java_home_json, java_release_json};
pub use test_ide::test_ide_folder_json;
pub use vm_options::hotswap_vm_options_json;
