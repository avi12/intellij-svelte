//! What a host tells the core: the project, and what differs between frameworks.

use std::path::{Path, PathBuf};

use oxc::transformer_plugins::ReplaceGlobalDefinesConfig;

use crate::code::transform::lower::Lowering;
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

/// What a define of an `import.meta.env` variable starts with.
const ENV_PREFIX: &str = "import.meta.env.";

/// The replacements of `define`, checked once and shared by every transform.
#[derive(Debug, Clone, Default)]
pub struct Defines {
    config: Option<ReplaceGlobalDefinesConfig>,
    /// The `import.meta.env` variables a define names, which win over the environment, as in Vite.
    env_names: Box<[String]>,
    typescript: TypeScriptSettings,
    lowering: Lowering,
}

/// What the project's `tsconfig.json` says of how `TypeScript` becomes `JavaScript`.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub(crate) struct TypeScriptSettings {
    /// The package whose JSX runtime `.tsx` files import (`jsxImportSource`).
    pub(crate) jsx_import_source: Option<String>,
    /// Whether an import stays although no code uses it, for what its module does
    /// (`verbatimModuleSyntax`); only a type's own goes.
    pub(crate) is_verbatim: bool,
}

impl Defines {
    /// # Errors
    ///
    /// When a name is no identifier, property chain or `typeof` of one, or a value no expression.
    pub fn new(defines: &[Define]) -> Result<Self> {
        if defines.is_empty() {
            return Ok(Self::default());
        }
        let env_names = defines
            .iter()
            .filter_map(|(name, _)| name.strip_prefix(ENV_PREFIX))
            .map(str::to_owned)
            .collect();
        ReplaceGlobalDefinesConfig::new(defines)
            .map(|config| Self {
                config: Some(config),
                env_names,
                ..Self::default()
            })
            .map_err(|diagnostics| {
                let reasons: Vec<String> = diagnostics.iter().map(ToString::to_string).collect();
                Error::Usage(format!("--define: {}", reasons.join("; ")))
            })
    }

    /// The same replacements for a host whose engine is `target` (`node22.19`, `chrome138`): finished
    /// syntax it does not parse is written in what it does.
    ///
    /// # Errors
    ///
    /// When `target` names no engine.
    pub fn for_engine(mut self, target: &str) -> Result<Self> {
        self.lowering = Lowering::for_target(target)?;
        Ok(self)
    }

    pub(crate) const fn lowering(&self) -> Lowering {
        self.lowering
    }

    /// What the project's `tsconfig.json` asks, which every transform shares like the replacements.
    pub(crate) const fn typescript(&self) -> &TypeScriptSettings {
        &self.typescript
    }

    /// Takes what the project's `tsconfig.json` asks; returns whether it differs.
    pub(crate) fn set_typescript(&mut self, settings: TypeScriptSettings) -> bool {
        let is_new = self.typescript != settings;
        self.typescript = settings;
        is_new
    }

    pub(crate) fn config(&self) -> Option<&ReplaceGlobalDefinesConfig> {
        self.config.as_ref()
    }

    /// Whether a define stands for `import.meta.env.<name>`.
    pub(crate) fn is_env_defined(&self, name: &str) -> bool {
        self.env_names.iter().any(|defined| defined == name)
    }
}

/// The shape the served scripts take.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum ModuleFormat {
    /// ES modules, as the code is written: the host imports them by URL, which it never unloads.
    #[default]
    Esm,
    /// The body of an async function that takes the helpers of Vite's module runner, so the host
    /// can free a module it replaced (see `code::transform::function_format`).
    Function,
}

impl ModuleFormat {
    /// The value of `--module-format` that asks for this format.
    pub(crate) const fn name(self) -> &'static str {
        match self {
            Self::Esm => "esm",
            Self::Function => "function",
        }
    }

    pub(crate) const ALL: [Self; 2] = [Self::Esm, Self::Function];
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
    /// Specifiers the host answers itself, left as written (an editor's API). One that ends with
    /// `/` stands for all that start with it.
    pub kept: Vec<String>,
    /// File name suffixes the host compiles although they end like a script (`.svelte.ts`).
    /// Whatever is no script goes to the host too.
    pub compiled_suffixes: Vec<String>,
    /// The prefix of the variables `import.meta.env` exposes.
    pub env_prefix: String,
    /// The mode that picks `.env.<mode>` files and is `import.meta.env.MODE`.
    pub mode: String,
    /// Whether installed packages are served as the project's own files are, so an edit of one
    /// swaps in. Their `CommonJS` files and those of packages of plain scripts go to the host's
    /// compiler. Otherwise the host imports them, all but their TypeScript.
    pub is_serving_dependencies: bool,
}

/// The last change of a module's `JavaScript` before it is served, for what only one host needs.
/// It must give the same code for the same input, or the module counts as edited. A host that has
/// one reaches the living instances of a class by it, so the function format tracks none for it.
pub type Finish = fn(&ModuleId, String) -> String;

/// One project to serve.
#[derive(Debug)]
pub struct Config {
    /// The project root, canonical (see [`canonical`]).
    pub root: PathBuf,
    /// The entry module.
    pub entry: ModuleId,
    /// A built framework folder that may be rebuilt during the run.
    pub framework: Option<PathBuf>,
    /// A file whose presence holds back every update: the host that runs the modules cannot take
    /// them yet, so they wait, and apply once the file is gone.
    pub hold: Option<PathBuf>,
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
    /// The shape scripts are served in (`--module-format`).
    pub module_format: ModuleFormat,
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
