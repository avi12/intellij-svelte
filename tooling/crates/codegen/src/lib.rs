//! The code generators of the repository: each reads its source of truth, and writes its files or,
//! in a check, says which of them are not what the source gives.

mod bridge;
mod error;
mod extensions;
mod format;
mod icons;
mod ide;
mod manifest;
mod output;
mod sniff;
mod theme;
mod typescript;
mod wire;

use std::path::Path;

pub use error::{Error, FileAction, Result};
pub use output::{Generator, Mode};

/// The Kotlin names of the wire, from the `TypeScript` ones in `src/protocol/names`.
///
/// ```no_run
/// codegen::generate_wire(std::path::Path::new("."), codegen::Mode::Check)?;
/// # Ok::<(), codegen::Error>(())
/// ```
pub fn generate_wire(root: &Path, mode: Mode) -> Result<()> {
    let outputs = wire::outputs(root)?;
    output::apply(root, &outputs, Generator::Wire, mode)
}

/// The host's Kotlin media signatures, from the table of `native/crates/media-sniff`.
///
/// ```no_run
/// codegen::generate_sniff(std::path::Path::new("."), codegen::Mode::Check)?;
/// # Ok::<(), codegen::Error>(())
/// ```
pub fn generate_sniff(root: &Path, mode: Mode) -> Result<()> {
    let outputs = sniff::outputs(root)?;
    output::apply(root, &outputs, Generator::Sniff, mode)
}

/// The typings a theme is written against, from the files the IDE at `ide_home` ships; without it,
/// from the cached keys of the build the typings were generated from.
///
/// ```no_run
/// codegen::generate_theme(std::path::Path::new("."), None, codegen::Mode::Write)?;
/// # Ok::<(), codegen::Error>(())
/// ```
pub fn generate_theme(root: &Path, ide_home: Option<&Path>, mode: Mode) -> Result<()> {
    let outputs = [theme::output(root, ide_home)?];
    output::apply(root, &outputs, Generator::Theme, mode)
}

/// The typed manifest's extension points and enums, and their data for the Rust toolchain, from the
/// merged model of `ides` (folders or cached builds); without them, of the builds the files were
/// generated from.
///
/// ```no_run
/// codegen::generate_manifest(std::path::Path::new("."), &[], codegen::Mode::Check)?;
/// # Ok::<(), codegen::Error>(())
/// ```
pub fn generate_manifest(root: &Path, ides: &[String], mode: Mode) -> Result<()> {
    let outputs = manifest::outputs(root, ides)?;
    output::apply(root, &outputs, Generator::Manifest, mode)
}

/// The typed extension points, from the merged model of `ides`; without them, of the builds the
/// file was generated from.
///
/// ```no_run
/// codegen::generate_extensions(std::path::Path::new("."), &[], codegen::Mode::Check)?;
/// # Ok::<(), codegen::Error>(())
/// ```
pub fn generate_extensions(root: &Path, ides: &[String], mode: Mode) -> Result<()> {
    let outputs = [extensions::output(root, ides)?];
    output::apply(root, &outputs, Generator::Extensions, mode)
}

/// The icon names of the IDE at `ide_home`; without it, of the cached catalogue of the build the
/// file was generated from.
///
/// ```no_run
/// codegen::generate_icons(std::path::Path::new("."), None, codegen::Mode::Check)?;
/// # Ok::<(), codegen::Error>(())
/// ```
pub fn generate_icons(root: &Path, ide_home: Option<&str>, mode: Mode) -> Result<()> {
    let outputs = [icons::output(root, ide_home)?];
    output::apply(root, &outputs, Generator::Icons, mode)
}

/// The typed bridge's modules, from the model of the IDE at `ide_home`; without it, of the build
/// they were generated from.
///
/// ```no_run
/// codegen::generate_bridge(std::path::Path::new("."), None, codegen::Mode::Check)?;
/// # Ok::<(), codegen::Error>(())
/// ```
pub fn generate_bridge(root: &Path, ide_home: Option<&str>, mode: Mode) -> Result<()> {
    let files = bridge::tree(root, ide_home)?;
    output::apply_folder(root, bridge::OUTPUT_FOLDER, &files, Generator::Bridge, mode)
}
