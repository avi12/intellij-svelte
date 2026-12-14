//! Names shared with the TypeScript side, which `src/cli/dev/dev-contract.test.ts` checks against it.

/// `HostPlace.RESOURCES`.
pub(crate) const RESOURCES: &str = "src/main/resources";
/// `HostPlace.APP`.
pub(crate) const APP: &str = "app";
/// `PLUGIN_XML_FILE`.
pub(crate) const PLUGIN_XML_FILE: &str = "META-INF/plugin.xml";
/// `TEXTMATE_FOLDER`.
pub(crate) const TEXTMATE_FOLDER: &str = "app/textmate";
/// `LSP_FOLDER`.
pub(crate) const LSP_FOLDER: &str = "app/lsp";
/// `USER_CODE_FAILURE`.
pub(crate) const USER_CODE_FAILURE: &str = "Your Java or Kotlin code did not build";
/// `DEV_HELD_FILE`.
pub(crate) const HELD_APP_FILE: &str = "held-app.txt";
/// `DEV_HOST_SEEN_FILE`.
pub(crate) const HOST_SEEN_FILE: &str = "host-seen.txt";
/// Where the host build writes the folders it compiles, one a line, relative to the host project.
pub(crate) const SOURCE_SETS_FILE: &str = "build/hot/source-sets.txt";
/// `USER_CODE_FOLDER`.
pub(crate) const USER_CODE_FOLDER: &str = "src/user";
