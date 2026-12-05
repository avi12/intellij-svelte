//! What a host tells the core: the project, and what differs between frameworks.

use std::path::{Path, PathBuf};

use oxc::transformer_plugins::ReplaceGlobalDefinesConfig;

use crate::error::{Error, Result};
use crate::module_id::ModuleId;

/// An import specifier and the path it leads to.
pub type Mapping = (String, PathBuf);

/// A global name and the expression that stands in for it, as Vite's `define` has them.
pub type Define = (String, String);

pub(crate) const ASSIGNMENT: char = '=';

/// Reads one `<name>=<expression>`.
///
/// # Errors
///
/// When the text has no `=`.
pub fn define(text: &str) -> Result<Define> {
    text.split_once(ASSIGNMENT)
        .map(|(name, value)| (name.to_owned(), value.to_owned()))
        .ok_or_else(|| Error::Usage(format!("--define needs <name>=<expression>, not {text}")))
}

/// The replacements of `define`, checked once and shared by every transform.
#[derive(Debug, Clone, Default)]
pub struct Defines(Option<ReplaceGlobalDefinesConfig>);

impl Defines {
    /// # Errors
    ///
    /// When a name is no identifier, property chain or `typeof` of one, or a value no expression.
    pub fn new(defines: &[Define]) -> Result<Self> {
        if defines.is_empty() {
            return Ok(Self::default());
        }
        ReplaceGlobalDefinesConfig::new(defines)
            .map(|config| Self(Some(config)))
            .map_err(|diagnostics| {
                let reasons: Vec<String> = diagnostics.iter().map(ToString::to_string).collect();
                Error::Usage(format!("--define: {}", reasons.join("; ")))
            })
    }

    pub(crate) fn config(&self) -> Option<&ReplaceGlobalDefinesConfig> {
        self.0.as_ref()
    }
}

/// What differs between the frameworks served.
#[derive(Debug, Clone)]
pub struct Profile {
    /// The export conditions dependencies and project packages resolve with.
    pub conditions: Vec<String>,
    /// The `package.json` fields that name a package's entry, most wanted first.
    pub main_fields: Vec<String>,
    /// The `package.json` fields that remap a package's files, such as `browser`.
    pub alias_fields: Vec<String>,
    /// Specifiers the host answers itself, left as written (an editor's API).
    pub kept: Vec<String>,
    /// File name suffixes the host compiles although they end like a script (`.svelte.ts`).
    /// Whatever is no script goes to the host too.
    pub compiled_suffixes: Vec<String>,
    /// The prefix of the variables `import.meta.env` exposes.
    pub env_prefix: String,
    /// The mode that picks `.env.<mode>` files and is `import.meta.env.MODE`.
    pub mode: String,
}

/// One project to serve.
#[derive(Debug)]
pub struct Config {
    /// The project root, canonical (see [`canonical`]).
    pub root: PathBuf,
    /// The entry module.
    pub entry: ModuleId,
    /// A built framework folder that may be rebuilt during the run.
    pub framework: Option<PathBuf>,
    /// Folders outside the root whose files are the project's too, such as a workspace's sibling
    /// packages.
    pub watched: Vec<PathBuf>,
    /// Directory names whose changes are not the project's.
    pub ignored: Vec<String>,
    /// Import prefixes and the folders or files they stand for.
    pub aliases: Vec<Mapping>,
    /// Global names and the expressions that replace them in every served module.
    pub defines: Defines,
    /// Exact specifiers that are no package, and the file each one is.
    pub modules: Vec<Mapping>,
    /// Whether the host already runs the modules, so none is started: it says which they are.
    pub is_adopting: bool,
    /// What the framework needs.
    pub profile: Profile,
}

/// The canonical form of an existing path, without the Windows verbatim prefix that JavaScript
/// runtimes and the resolver do not expect.
///
/// # Errors
///
/// When the path does not exist or cannot be read.
pub fn canonical(path: &Path) -> Result<PathBuf> {
    let resolved = std::fs::canonicalize(path).map_err(|source| Error::file(path, source))?;
    let plain = resolved
        .to_str()
        .and_then(|text| text.strip_prefix(r"\\?\"))
        .map(PathBuf::from);
    Ok(plain.unwrap_or(resolved))
}
