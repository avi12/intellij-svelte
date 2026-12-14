//! The VM options the developer's own IDE starts with, found as its launcher finds them: `dev`
//! keeps exactly one line there that loads the hot-swap agent (`tooling/crates/hotswap-agent`).

use std::fs;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use tool_folders::{exchange_option, exchanges_of, plugin_exchange, HOTSWAP_FOLDER};

use crate::environment::ide_home::product_info;
use crate::environment::ide_plugins::user_folders;
use crate::environment::machine::{Machine, Platform};
use crate::error::{from_json, to_json, Error, Result};
use crate::javascript::path::join;

const AGENT_PATH: &str = "-agentpath:";
const JAVA_AGENT: &str = "-javaagent:";
/// After the IDE's `envVarBaseName`: the variable that names a VM options file of its own.
const VM_OPTIONS_VARIABLE: &str = "_VM_OPTIONS";
/// Beside the VM options file: the file as it was before `dev` first changed it.
const BACKUP_SUFFIX: &str = ".intellij-svelte.bak";
const PENDING_SUFFIX: &str = ".intellij-svelte.tmp";
const CRLF: &str = "\r\n";
const LINE_FEED: &str = "\n";

/// Whether a line of VM options loads an agent of ours, of any kind or version.
fn is_ours(line: &str) -> bool {
    let option = line.trim();
    let is_agent = option.starts_with(AGENT_PATH) || option.starts_with(JAVA_AGENT);
    is_agent && option.contains(HOTSWAP_FOLDER)
}

/// The lines of ours a text holds.
fn our_lines(text: &str) -> Vec<String> {
    text.lines()
        .filter(|line| is_ours(line))
        .map(|line| line.trim().to_owned())
        .collect()
}

/// The text with `wanted` as its one line of ours, where the first one was or else at the end; every
/// other line and every line ending stays as it was. `None` when the text already is so.
pub(crate) fn with_agent_line(text: &str, wanted: &str) -> Option<String> {
    let newline = if text.contains(CRLF) { CRLF } else { LINE_FEED };
    let mut out = String::with_capacity(text.len() + wanted.len() + newline.len());
    let mut is_placed = false;
    for line in text.split_inclusive('\n') {
        let content = line.trim_end_matches(['\r', '\n']);
        if !is_ours(content) {
            out.push_str(line);
            continue;
        }
        if is_placed {
            continue;
        }
        is_placed = true;
        out.push_str(wanted);
        out.push_str(line.strip_prefix(content).unwrap_or_default());
    }
    if !is_placed {
        let is_line_open = !out.is_empty() && !out.ends_with('\n');
        if is_line_open {
            out.push_str(newline);
        }
        out.push_str(wanted);
        // A file whose lines all end keeps them so
        let is_ended = text.is_empty() || text.ends_with('\n');
        if is_ended {
            out.push_str(newline);
        }
    }
    (out != text).then_some(out)
}

/// The VM options file the user's IDE reads, and the IDE's own, which a first copy starts from.
#[derive(Debug)]
struct VmOptionsFiles {
    user: PathBuf,
    ide: Option<PathBuf>,
}

fn launch_os(platform: Platform) -> &'static str {
    match platform {
        Platform::Windows => "Windows",
        Platform::Mac => "macOS",
        Platform::Linux => "Linux",
    }
}

/// As the launcher looks: the file `<envVarBaseName>_VM_OPTIONS` names, else the one of the IDE's
/// own name in its settings folder.
fn vm_options_files(ide_home: &str, machine: &Machine) -> Result<VmOptionsFiles> {
    let info = product_info(ide_home)
        .ok_or_else(|| Error::Build(format!("{ide_home} has no product-info.json")))?;
    let system = launch_os(machine.platform);
    let launch = info.launch.iter().find(|launch| launch.system == system);
    let ide =
        launch.map(|launch| PathBuf::from(join(&[&info.folder, &launch.vm_options_file_path])));
    let variable = info
        .env_var_base_name
        .as_ref()
        .map(|base| format!("{base}{VM_OPTIONS_VARIABLE}"));
    let named = variable
        .as_deref()
        .and_then(|name| machine.variable(name))
        .filter(|file| !file.trim().is_empty());
    if let Some(named) = named {
        return Ok(VmOptionsFiles {
            user: PathBuf::from(named.trim()),
            ide,
        });
    }
    let file_name = ide.as_deref().and_then(Path::file_name).ok_or_else(|| {
        Error::Build(format!(
            "the product-info.json of {ide_home} names no VM options file for {system}"
        ))
    })?;
    let data_name = info.data_directory_name.as_deref().ok_or_else(|| {
        Error::Build(format!(
            "the product-info.json of {ide_home} names no data directory"
        ))
    })?;
    let settings = user_folders(data_name, machine).settings;
    Ok(VmOptionsFiles {
        user: Path::new(&settings).join(file_name),
        ide,
    })
}

fn failed(file: &Path, source: &std::io::Error) -> Error {
    Error::Build(format!("{}: {source}", file.display()))
}

/// A file's text, or `None` when there is no file.
fn read_text(file: &Path) -> Result<Option<String>> {
    match fs::read(file) {
        Ok(bytes) => Ok(Some(String::from_utf8_lossy(&bytes).into_owned())),
        Err(source) if source.kind() == ErrorKind::NotFound => Ok(None),
        Err(source) => Err(failed(file, &source)),
    }
}

/// Writes a file whole or not at all: beside it first, then renamed over it.
fn write_atomically(file: &Path, content: &[u8]) -> Result<()> {
    if let Some(folder) = file.parent() {
        fs::create_dir_all(folder).map_err(|source| failed(folder, &source))?;
    }
    let mut pending = file.as_os_str().to_owned();
    pending.push(PENDING_SUFFIX);
    let pending = PathBuf::from(pending);
    fs::write(&pending, content).map_err(|source| failed(&pending, &source))?;
    fs::rename(&pending, file).map_err(|source| failed(file, &source))
}

/// The agent's library in the exchange folder, copied there under its own, hashed, name unless a
/// copy is there: a running IDE holds that file open, so it is never written again.
fn agent_in(exchange: &Path, library: &Path) -> Result<PathBuf> {
    let name = library
        .file_name()
        .ok_or_else(|| Error::Build(format!("{} names no file", library.display())))?;
    let copy = exchange.join(name);
    let is_in_place = copy == library;
    if is_in_place {
        return Ok(copy);
    }
    let wanted = fs::read(library).map_err(|source| failed(library, &source))?;
    match fs::read(&copy) {
        Ok(found) if found == wanted => Ok(copy),
        Ok(_) => Err(Error::Build(format!(
            "{} differs from {}, whose name it has: delete it while your IDE is closed",
            copy.display(),
            library.display()
        ))),
        Err(source) if source.kind() == ErrorKind::NotFound => {
            write_atomically(&copy, &wanted)?;
            Ok(copy)
        }
        Err(source) => Err(failed(&copy, &source)),
    }
}

/// `{ ideHome, machine, pluginsFolder, pluginName, agent }`: the IDE, the plugins folder `dev`
/// installs into, the plugin, and the agent's library, named by its content.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct HotswapInput {
    ide_home: String,
    machine: Machine,
    plugins_folder: String,
    plugin_name: String,
    agent: String,
}

/// What the VM options file holds now.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct HotswapVmOptions {
    file: String,
    /// The line of ours it holds.
    line: String,
    /// The lines of ours it held before.
    before: Vec<String>,
    is_changed: bool,
}

/// The exchange folders the lines of ours already name, but a folder of an older layout, which was
/// the hot-swap folder itself: each plugin has a folder of its own in it now.
fn known_exchanges(lines: &[String], root: &Path) -> Vec<PathBuf> {
    lines
        .iter()
        .filter_map(|line| line.split_once('=').map(|(_, option)| option))
        .flat_map(|option| exchanges_of(option.as_ref()))
        .filter(|exchange| exchange != root)
        .collect()
}

/// Keeps the one line of ours in the IDE's VM options: the agent, copied beside the plugins
/// folder, with an exchange folder for this plugin among those of the plugins already there, so a
/// second plugin adds its own without replacing the first. A first change keeps a backup of the
/// file.
fn hotswap_vm_options(input: &HotswapInput) -> Result<HotswapVmOptions> {
    let files = vm_options_files(&input.ide_home, &input.machine)?;
    let plugins = Path::new(&input.plugins_folder);
    let root = plugins.with_file_name(HOTSWAP_FOLDER);
    let exchange = plugin_exchange(plugins, &input.plugin_name);
    let agent = agent_in(&root, Path::new(&input.agent))?;
    let own = read_text(&files.user)?;
    let current = match (&own, &files.ide) {
        (Some(text), _) => text.clone(),
        (None, Some(ide)) => read_text(ide)?.unwrap_or_default(),
        (None, None) => String::new(),
    };
    let before = our_lines(&current);
    let mut exchanges = known_exchanges(&before, &root);
    if !exchanges.contains(&exchange) {
        exchanges.push(exchange);
    }
    let option = exchange_option(&exchanges)
        .map_err(|source| Error::Build(format!("an exchange folder cannot be listed: {source}")))?;
    let line = format!(
        "{AGENT_PATH}{}={}",
        agent.display(),
        option.to_string_lossy()
    );
    let file = files.user.display().to_string();
    let Some(text) = with_agent_line(&current, &line) else {
        return Ok(HotswapVmOptions {
            file,
            line,
            before,
            is_changed: false,
        });
    };
    let mut backup = files.user.as_os_str().to_owned();
    backup.push(BACKUP_SUFFIX);
    let backup = PathBuf::from(backup);
    let is_first_change = own.is_some() && !backup.exists();
    if is_first_change {
        fs::copy(&files.user, &backup).map_err(|source| failed(&backup, &source))?;
    }
    write_atomically(&files.user, text.as_bytes())?;
    Ok(HotswapVmOptions {
        file,
        line,
        before,
        is_changed: true,
    })
}

/// `{ ideHome, machine, pluginsFolder, agent }` to `{ file, line, before, isChanged }`.
pub fn hotswap_vm_options_json(input: &str) -> Result<String> {
    to_json(&hotswap_vm_options(&from_json(input)?)?)
}

#[cfg(test)]
mod tests;
