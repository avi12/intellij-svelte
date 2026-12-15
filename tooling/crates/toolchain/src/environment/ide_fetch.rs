//! The IDE the build fetches when none is given or installed: the pinned `WebStorm` release, kept in
//! the machine's IDE cache, as the `IntelliJ` Platform Gradle Plugin fetches its target platform.

use serde::Serialize;
use tool_folders::OWN_FOLDER;

use crate::environment::machine::{Machine, Platform};
use crate::javascript::path::join;

/// The variable that moves the IDE cache away from `~/.intellij-svelte/ides`.
pub(crate) const CACHE_VARIABLE: &str = "INTELLIJ_SVELTE_IDE_CACHE";
/// The variable that, set to [`DISCOVERY_OFF`], skips the IDEs installed in the usual places.
pub(crate) const DISCOVERY_VARIABLE: &str = "INTELLIJ_SVELTE_IDE_DISCOVERY";
const DISCOVERY_OFF: &str = "off";
const CACHE_FOLDER: &str = "ides";

/// The one IDE release a build fetches: the single source of its product and version.
const PINNED_PRODUCT: &str = "WebStorm";
const PINNED_VERSION: &str = "2026.3.1";
const DOWNLOADS: &str = "https://download.jetbrains.com/webstorm/";
/// `JetBrains` publishes each archive's SHA-256 beside it, under this suffix.
const CHECKSUM_SUFFIX: &str = ".sha256";
const ARM_ARCH: &str = "arm64";

/// An IDE archive to download, check and unpack into `folder`.
#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Fetch {
    name: String,
    version: String,
    url: String,
    checksum_url: String,
    pub(crate) folder: String,
}

/// Whether the IDEs installed in the usual places count.
pub(crate) fn is_discovery_on(machine: &Machine) -> bool {
    machine
        .variable(DISCOVERY_VARIABLE)
        .is_none_or(|value| !value.eq_ignore_ascii_case(DISCOVERY_OFF))
}

/// The part of a file or folder name that marks an ARM build.
fn arch_suffix(arch: &str) -> &'static str {
    let is_arm = arch == ARM_ARCH;
    if is_arm {
        return "-aarch64";
    }
    ""
}

/// The archive of the pinned IDE for this OS and architecture; none for macOS, whose IDE ships only
/// as a disk image.
fn archive_name(platform: Platform, arch: &str) -> Option<String> {
    let arm = arch_suffix(arch);
    let suffix = match platform {
        Platform::Windows => ".win.zip",
        Platform::Linux => ".tar.gz",
        Platform::Mac => return None,
    };
    Some(format!("{PINNED_PRODUCT}-{PINNED_VERSION}{arm}{suffix}"))
}

/// Where the pinned IDE is fetched from and kept, on this machine.
pub(crate) fn pinned_fetch(machine: &Machine, arch: &str) -> Option<Fetch> {
    let archive = archive_name(machine.platform, arch)?;
    let root = machine.variable(CACHE_VARIABLE).map_or_else(
        || machine.under_home(&[OWN_FOLDER, CACHE_FOLDER]),
        str::to_owned,
    );
    let url = format!("{DOWNLOADS}{archive}");
    Some(Fetch {
        name: PINNED_PRODUCT.to_owned(),
        version: PINNED_VERSION.to_owned(),
        checksum_url: format!("{url}{CHECKSUM_SUFFIX}"),
        url,
        folder: join(&[
            &root,
            &format!("{PINNED_PRODUCT}-{PINNED_VERSION}{}", arch_suffix(arch)),
        ]),
    })
}

#[cfg(test)]
mod tests {
    use crate::environment::ide_fetch::{is_discovery_on, pinned_fetch};
    use crate::environment::machine::windows_machine;

    #[test]
    fn the_pinned_ide_is_fetched_into_the_cache_the_variable_names() {
        let machine = windows_machine("home", &[("INTELLIJ_SVELTE_IDE_CACHE", "cache")]);
        let fetch = pinned_fetch(&machine, "x64").unwrap();
        assert!(fetch.url.ends_with("/WebStorm-2026.3.1.win.zip"));
        assert_eq!(fetch.checksum_url, format!("{}.sha256", fetch.url));
        assert!(fetch.folder.starts_with("cache"));
    }

    #[test]
    fn discovery_is_on_unless_the_variable_says_off() {
        assert!(is_discovery_on(&windows_machine("home", &[])));
        let off = windows_machine("home", &[("INTELLIJ_SVELTE_IDE_DISCOVERY", "off")]);
        assert!(!is_discovery_on(&off));
    }
}
