//! The IDE a plugin is built against and run in, found by its `product-info.json`.

use std::cmp::Ordering;
use std::fs;
use std::path::Path;

use rayon::prelude::*;
use serde::{Deserialize, Deserializer, Serialize};

use crate::environment::ide_fetch::{is_discovery_on, pinned_fetch, Fetch};
use crate::environment::machine::{Machine, Platform};
use crate::error::{from_json, to_json, Error, Result};
use crate::javascript::path::{join, resolve};

const PRODUCT_INFO: &str = "product-info.json";
const FALLBACK_VARIABLE: &str = "WEBSTORM_HOME";
/// The products to build against, best first; any other IDE that has a product-info.json comes
/// after them.
const PREFERRED_PRODUCTS: [&str; 6] = [
    "WebStorm",
    "IntelliJ IDEA",
    "PhpStorm",
    "PyCharm",
    "GoLand",
    "RubyMine",
];
const TOOLBOX_DEPTH: usize = 3;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ProductInfo {
    name: String,
    build_number: String,
    #[serde(default, deserialize_with = "present_string")]
    pub(crate) data_directory_name: Option<String>,
    /// The prefix of the IDE's environment variables, such as `WEBIDE` for `WEBIDE_VM_OPTIONS`.
    #[serde(default, deserialize_with = "present_string")]
    pub(crate) env_var_base_name: Option<String>,
    /// How the IDE starts on each OS.
    #[serde(default)]
    pub(crate) launch: Vec<Launch>,
    /// The folder of the `product-info.json` read, which the paths of [`Launch`] are relative to.
    #[serde(skip)]
    pub(crate) folder: String,
}

/// How the IDE starts on one OS and architecture.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Launch {
    /// `Windows`, `macOS` or `Linux`.
    #[serde(rename = "os")]
    pub(crate) system: String,
    /// The IDE's own VM options, whose file name the user's copy in the settings folder takes.
    pub(crate) vm_options_file_path: String,
}

/// An optional key that, when present, must be a string: `null` is refused.
fn present_string<'de, D: Deserializer<'de>>(
    deserializer: D,
) -> std::result::Result<Option<String>, D::Error> {
    String::deserialize(deserializer).map(Some)
}

/// An IDE found on this machine.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct FoundIde {
    home: String,
    name: String,
    build_number: String,
}

/// The folders that hold IDE installs: each one's children are IDEs, or, for the Toolbox, three
/// levels down.
#[derive(Debug)]
struct InstallRoots {
    flat: Vec<String>,
    toolbox: Vec<String>,
}

/// What the `product-info.json` of the IDE at `home` says, when it is an IDE folder.
pub(crate) fn product_info(home: &str) -> Option<ProductInfo> {
    let macos = join(&[home, "Contents", "Resources"]);
    [home.to_owned(), macos].into_iter().find_map(|folder| {
        let bytes = fs::read(join(&[&folder, PRODUCT_INFO])).ok()?;
        let info: ProductInfo = serde_json::from_str(&String::from_utf8_lossy(&bytes)).ok()?;
        Some(ProductInfo { folder, ..info })
    })
}

fn read_ide(home: String) -> Option<FoundIde> {
    let info = product_info(&home)?;
    Some(FoundIde {
        home,
        name: info.name,
        build_number: info.build_number,
    })
}

/// The folders directly in `folder`, by name; links are not followed.
fn child_folders(folder: &str) -> Vec<String> {
    let Ok(entries) = fs::read_dir(Path::new(folder)) else {
        return Vec::new();
    };
    let mut folders: Vec<String> = entries
        .filter_map(std::result::Result::ok)
        .filter(|entry| entry.file_type().is_ok_and(|kind| kind.is_dir()))
        .map(|entry| join(&[folder, &entry.file_name().to_string_lossy()]))
        .collect();
    folders.sort_unstable();
    folders
}

fn descendants(folder: &str, depth: usize) -> Vec<String> {
    let mut level = vec![folder.to_owned()];
    for _ in 0..depth {
        level = level.iter().flat_map(|each| child_folders(each)).collect();
    }
    level
}

/// The folders that hold IDE installs on this OS: the installers' defaults and the `JetBrains`
/// Toolbox.
fn install_roots(machine: &Machine) -> InstallRoots {
    match machine.platform {
        Platform::Windows => {
            let programs = machine.folder_or_home("LOCALAPPDATA", &["AppData", "Local"]);
            let program_files = machine
                .variable("ProgramFiles")
                .unwrap_or("C:\\Program Files");
            InstallRoots {
                flat: vec![
                    join(&[&programs, "Programs"]),
                    join(&[program_files, "JetBrains"]),
                ],
                toolbox: vec![join(&[&programs, "JetBrains", "Toolbox", "apps"])],
            }
        }
        Platform::Mac => InstallRoots {
            flat: vec![
                "/Applications".to_owned(),
                machine.under_home(&["Applications"]),
            ],
            toolbox: vec![machine.under_home(&[
                "Library",
                "Application Support",
                "JetBrains",
                "Toolbox",
                "apps",
            ])],
        },
        Platform::Linux => InstallRoots {
            flat: vec![
                "/opt".to_owned(),
                "/usr/local".to_owned(),
                machine.under_home(&["opt"]),
            ],
            toolbox: vec![machine.under_home(&[".local", "share", "JetBrains", "Toolbox", "apps"])],
        },
    }
}

/// Every IDE under the install roots.
fn find_ides(roots: &InstallRoots) -> Vec<FoundIde> {
    let flat = roots.flat.iter().flat_map(|folder| child_folders(folder));
    let toolbox = roots
        .toolbox
        .iter()
        .flat_map(|folder| descendants(folder, TOOLBOX_DEPTH));
    let folders: Vec<String> = flat.chain(toolbox).collect();
    folders.into_par_iter().filter_map(read_ide).collect()
}

fn product_rank(name: &str) -> usize {
    PREFERRED_PRODUCTS
        .iter()
        .position(|product| name.starts_with(product))
        .unwrap_or(PREFERRED_PRODUCTS.len())
}

/// Compares build numbers part by part, over the parts of `first`: a part `second` lacks counts as
/// zero, and a part that is no number decides nothing.
fn compare_builds(first: &str, second: &str) -> Ordering {
    let number = |part: &str| {
        if part.is_empty() {
            return Some(0);
        }
        part.parse::<u64>().ok()
    };
    let mut right = second.split(['.', '-']);
    for part in first.split(['.', '-']) {
        let other = right.next().map_or(Some(0), number);
        let (Some(left), Some(other)) = (number(part), other) else {
            continue;
        };
        let is_decided = left != other;
        if is_decided {
            return left.cmp(&other);
        }
    }
    Ordering::Equal
}

/// The best IDE to build against: a preferred product over another, and the newest build of a
/// product.
fn pick_ide(ides: Vec<FoundIde>) -> Option<FoundIde> {
    ides.into_iter().min_by(|first, second| {
        product_rank(&first.name)
            .cmp(&product_rank(&second.name))
            .then_with(|| compare_builds(&second.build_number, &first.build_number))
    })
}

/// The IDE at the folder the developer named.
fn given_ide(given: &str, variable: &str) -> Result<FoundIde> {
    read_ide(resolve(&[".", given])).ok_or_else(|| {
        Error::Build(format!(
            "{given} is not an IDE folder (no {PRODUCT_INFO} in it): pass the folder that holds bin/ and lib/ with --ide, or fix {variable}"
        ))
    })
}

/// What no IDE found says, naming every way to give one.
fn not_found(variable: &str, is_discovery_on: bool) -> Error {
    let why = if is_discovery_on {
        "No JetBrains IDE found in the usual places"
    } else {
        "No JetBrains IDE given (discovery of installed IDEs is off)"
    };
    Error::Build(format!(
        "{why}: install WebStorm or IntelliJ IDEA, or pass its folder with --ide <folder> or set {variable}"
    ))
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Request {
    flag: Option<String>,
    /// The environment variable that names the IDE's folder.
    variable: String,
    machine: Machine,
    /// The CPU architecture, as Node names it, which picks the IDE build to fetch.
    #[serde(default)]
    arch: String,
    /// Whether an IDE that is neither given nor installed may be fetched.
    #[serde(default)]
    can_fetch: bool,
}

/// What the lookup came to: an IDE to use, or one to fetch first.
#[derive(Debug, Serialize)]
#[serde(untagged)]
enum Resolved {
    Found(FoundIde),
    Fetch { fetch: Fetch },
}

/// `{ flag?, variable, machine, arch?, canFetch? }` to `{ home, name, buildNumber }` or `{ fetch }`:
/// `--ide`, then `variable` and `WEBSTORM_HOME`, then the best IDE installed in the usual places
/// (unless discovery is off), then the pinned IDE in the cache, then, when allowed, that IDE to
/// fetch.
pub fn resolve_ide_home_json(input: &str) -> Result<String> {
    let Request {
        flag,
        variable,
        machine,
        arch,
        can_fetch,
    } = from_json(input)?;
    let given = flag
        .as_deref()
        .or_else(|| machine.variable(&variable))
        .or_else(|| machine.variable(FALLBACK_VARIABLE));
    if let Some(folder) = given {
        return to_json(&Resolved::Found(given_ide(folder, &variable)?));
    }
    let is_discovery = is_discovery_on(&machine);
    if is_discovery {
        if let Some(ide) = pick_ide(find_ides(&install_roots(&machine))) {
            return to_json(&Resolved::Found(ide));
        }
    }
    let Some(fetch) = pinned_fetch(&machine, &arch) else {
        return Err(not_found(&variable, is_discovery));
    };
    if let Some(ide) = read_ide(fetch.folder.clone()) {
        return to_json(&Resolved::Found(ide));
    }
    if can_fetch {
        return to_json(&Resolved::Fetch { fetch });
    }
    Err(not_found(&variable, is_discovery))
}

#[cfg(test)]
mod tests {
    use std::fs;

    use serde_json::json;

    use crate::environment::ide_home::{
        find_ides, not_found, pick_ide, resolve_ide_home_json, FoundIde, InstallRoots,
    };
    use crate::javascript::path::join;

    const VARIABLE: &str = "INTELLIJ_SVELTE_IDE_HOME";

    fn install_ide(home: &str, name: &str, build_number: &str) {
        fs::create_dir_all(home).unwrap();
        let info = json!({ "name": name, "buildNumber": build_number });
        fs::write(join(&[home, "product-info.json"]), info.to_string()).unwrap();
    }

    fn ide(home: &str, name: &str, build_number: &str) -> FoundIde {
        FoundIde {
            home: home.to_owned(),
            name: name.to_owned(),
            build_number: build_number.to_owned(),
        }
    }

    fn resolve_flag(flag: &str) -> crate::error::Result<String> {
        let machine = json!({ "platform": "win32", "home": "home", "env": {} });
        let input = json!({ "flag": flag, "variable": VARIABLE, "machine": machine });
        resolve_ide_home_json(&input.to_string())
    }

    #[test]
    fn the_best_ide_is_a_preferred_product_then_the_newest_build() {
        let picked = pick_ide(vec![
            ide("a", "PyCharm", "263.9"),
            ide("b", "WebStorm", "262.100"),
            ide("c", "WebStorm", "263.7307.202"),
        ]);
        assert_eq!(picked.unwrap().home, "c");
    }

    #[test]
    fn ides_are_found_flat_and_under_the_toolbox_layout() {
        let folder = tempfile::tempdir().unwrap();
        let root = folder.path().to_str().unwrap();
        install_ide(&join(&[root, "flat", "WebStorm"]), "WebStorm", "263.1");
        let toolbox = join(&[root, "toolbox", "WebStorm", "ch-0", "263.2"]);
        install_ide(&toolbox, "WebStorm", "263.2");
        let ides = find_ides(&InstallRoots {
            flat: vec![join(&[root, "flat"])],
            toolbox: vec![join(&[root, "toolbox"])],
        });
        let builds: Vec<&str> = ides.iter().map(|each| each.build_number.as_str()).collect();
        assert_eq!(builds, ["263.1", "263.2"]);
    }

    #[test]
    fn a_given_ide_wins_and_a_wrong_folder_names_the_fix() {
        let folder = tempfile::tempdir().unwrap();
        let root = folder.path().to_str().unwrap();
        let given = join(&[root, "mine"]);
        install_ide(&given, "PhpStorm", "263.5");
        assert!(resolve_flag(&given)
            .unwrap()
            .contains("\"name\":\"PhpStorm\""));
        let refused = resolve_flag(&join(&[root, "nope"])).unwrap_err();
        assert!(refused.to_string().contains("--ide"));
    }

    #[test]
    fn nothing_installed_fails_naming_the_flag_and_the_variable() {
        let refused = not_found(VARIABLE, true).to_string();
        assert!(refused.contains("--ide <folder> or set INTELLIJ_SVELTE_IDE_HOME"));
        assert!(not_found(VARIABLE, false).to_string().contains("discovery"));
    }

    fn resolve_none(env: &serde_json::Value, can_fetch: bool) -> crate::error::Result<String> {
        let machine = json!({ "platform": "win32", "home": "home", "env": env });
        let input = json!({
            "variable": VARIABLE, "machine": machine, "arch": "x64", "canFetch": can_fetch
        });
        resolve_ide_home_json(&input.to_string())
    }

    #[test]
    fn nothing_found_asks_for_the_fetch_only_when_allowed() {
        let off = json!({ "INTELLIJ_SVELTE_IDE_DISCOVERY": "off", "INTELLIJ_SVELTE_IDE_CACHE": "nowhere" });
        assert!(resolve_none(&off, true).unwrap().contains("\"fetch\""));
        assert!(resolve_none(&off, false).is_err());
    }

    #[test]
    fn a_cached_ide_is_found_without_a_fetch() {
        let folder = tempfile::tempdir().unwrap();
        let root = folder.path().to_str().unwrap();
        install_ide(&join(&[root, "WebStorm-2026.3.1"]), "WebStorm", "263.9");
        let env =
            json!({ "INTELLIJ_SVELTE_IDE_DISCOVERY": "off", "INTELLIJ_SVELTE_IDE_CACHE": root });
        let found = resolve_none(&env, true).unwrap();
        assert!(found.contains("\"buildNumber\":\"263.9\""));
    }
}
