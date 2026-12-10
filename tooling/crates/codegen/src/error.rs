//! What stops a generator, each naming the file or key and the fix.

use std::path::{Path, PathBuf};

/// A generator's result.
pub type Result<T> = std::result::Result<T, Error>;

fn of_build(build: Option<&str>) -> String {
    build.map_or_else(String::new, |build| format!(" of {build}"))
}

/// What was being done to a file when it failed.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum FileAction {
    /// Reading it.
    Read,
    /// Creating its folder.
    Create,
    /// Writing it.
    Write,
    /// Removing it.
    Remove,
}

impl std::fmt::Display for FileAction {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter.write_str(match self {
            Self::Read => "cannot read",
            Self::Create => "cannot create",
            Self::Write => "cannot write",
            Self::Remove => "cannot remove",
        })
    }
}

/// What stops a generator.
#[derive(Debug, thiserror::Error)]
pub enum Error {
    /// A file or folder could not be read or written.
    #[error("{action} {}: {source}", path.display())]
    File {
        /// What was being done.
        action: FileAction,
        /// The file.
        path: PathBuf,
        /// Why not.
        source: std::io::Error,
    },
    /// Generated files differ from what their source gives.
    #[error("{files} not what {source_name} give: run bun run {script}")]
    Drift {
        /// The files, comma separated.
        files: String,
        /// What they are generated from.
        source_name: &'static str,
        /// The package script that regenerates them.
        script: &'static str,
    },
    /// A `TypeScript` source has syntax errors.
    #[error("{file}: cannot parse: {reason}")]
    Syntax {
        /// The source.
        file: String,
        /// The first error.
        reason: String,
    },
    /// A source does not export the constant the generator reads.
    #[error("{file} does not export {constant} as {expected}")]
    MissingExport {
        /// The source.
        file: String,
        /// The constant.
        constant: String,
        /// The shape it has to have.
        expected: &'static str,
    },
    /// A member of a names object is not a plain `NAME: "value"`.
    #[error("{file}: {constant} has a member that is not `NAME: \"value\"`: the generator reads only string literals")]
    NotLiteral {
        /// The source.
        file: String,
        /// The object.
        constant: String,
    },
    /// The aggregator spreads an object it does not import from the areas.
    #[error("{file} spreads {constant}, which it does not import from src/protocol/areas")]
    UnknownArea {
        /// The aggregator.
        file: &'static str,
        /// The object.
        constant: String,
    },
    /// A name cannot be a Kotlin constant.
    #[error(
        "\"{0}\" is not a Kotlin constant name: spell it UPPER_SNAKE_CASE in src/protocol/names"
    )]
    ConstantName(String),
    /// A value would need escaping in a Kotlin string.
    #[error("The value of {name} ({value}) has a quote, backslash, dollar or newline, which the generator does not escape")]
    ConstantValue {
        /// The constant.
        name: String,
        /// Its value.
        value: String,
    },
    /// The folder given as the IDE is not one.
    #[error("{} is not an IDE folder (no build.txt): pass the folder that holds bin and lib as --ide", .0.display())]
    NotAnIde(PathBuf),
    /// A jar of the IDE could not be read.
    #[error("{}: {source}", path.display())]
    Jar {
        /// The jar.
        path: PathBuf,
        /// Why not.
        source: zip::result::ZipError,
    },
    /// The IDE does not describe its themes.
    #[error("{} ({build}) has no {entry} in its jars: the theme keys need an IDE of 2023.1 or later", ide_home.display())]
    NoThemeFile {
        /// The IDE folder.
        ide_home: PathBuf,
        /// Its build number.
        build: String,
        /// The missing entry.
        entry: &'static str,
    },
    /// A JSON file is not what the generator reads.
    #[error("{name}: {source}")]
    Json {
        /// The file or jar entry.
        name: String,
        /// What is wrong.
        source: serde_json::Error,
    },
    /// A pattern of the generator does not compile.
    #[error(transparent)]
    Pattern(#[from] regex::Error),
    /// There are no keys to generate from.
    #[error("No theme keys{} in the cache: pass --ide <IDE folder> or set {variable}", of_build(.build.as_deref()))]
    NoCachedKeys {
        /// The build the typings were generated from.
        build: Option<String>,
        /// The environment variable that names the IDE.
        variable: &'static str,
    },
    /// The metadata model, the bridge or the icon catalogue could not be read or rendered.
    #[error(transparent)]
    Toolchain(#[from] toolchain::error::Error),
    /// There is no model to generate from.
    #[error("No metadata model{} in the cache: pass --ide <IDE folder> or set {variable}", of_build(.build.as_deref()))]
    NoModel {
        /// The build the files were generated from.
        build: Option<String>,
        /// The environment variable that names the IDE.
        variable: &'static str,
    },
    /// There are no icon names to generate from.
    #[error("No icon catalogue{} in the cache: pass --ide <IDE folder> or set {variable}", of_build(.build.as_deref()))]
    NoIcons {
        /// The build the file was generated from.
        build: Option<String>,
        /// The environment variable that names the IDE.
        variable: &'static str,
    },
    /// What `--ide` names is neither a folder nor a cached build.
    #[error("{0} is neither an IDE folder nor a build whose metadata model is cached")]
    UnknownIde(String),
    /// The dumper wrote something that is not a model of this shape.
    #[error("{} is not a metadata model", .0.display())]
    NotAModel(PathBuf),
    /// The JVM tool that reads an IDE failed.
    #[error("cannot run the metadata dumper in tooling/metadata: {0}")]
    Dumper(String),
    /// The repository's formatter failed.
    #[error("cannot format the generated files (is bun install done?): {0}")]
    Formatter(String),
    /// Two Java enums would get one `TypeScript` name.
    #[error("{types} would both be named {name}: extend enum_name in tooling/crates/codegen/src/manifest/enums.rs to tell them apart")]
    EnumClash {
        /// The Java types.
        types: String,
        /// The shared name.
        name: String,
    },
    /// A common attribute is written in a way the generator does not read.
    #[error("{file}: COMMON_ATTRIBUTES.{name} is not `z.string()` or `z.enum(Name)` with `.min(n)` or `.optional()`: teach tooling/crates/codegen/src/manifest/point_data/common.rs the new call")]
    CommonAttribute {
        /// The source.
        file: &'static str,
        /// The attribute.
        name: String,
    },
    /// The user has no home folder, where the keys are cached.
    #[error("cannot find the home folder, where the theme keys are cached")]
    NoHome,
}

impl Error {
    /// Wraps an I/O error with what was being done and to which file.
    pub(crate) fn file(
        action: FileAction,
        path: &Path,
    ) -> impl FnOnce(std::io::Error) -> Self + '_ {
        move |source| Self::File {
            action,
            path: path.to_path_buf(),
            source,
        }
    }
}
