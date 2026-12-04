//! The server's error type.

use std::path::{Path, PathBuf};

/// A result of the server.
pub type Result<T> = std::result::Result<T, Error>;

/// Everything that can go wrong while serving.
#[derive(Debug, thiserror::Error)]
pub enum Error {
    /// The command line is wrong.
    #[error("{0}")]
    Usage(String),
    /// A file could not be read.
    #[error("{}: {source}", path.display())]
    File {
        /// The file.
        path: PathBuf,
        /// Why.
        source: std::io::Error,
    },
    /// A path cannot be written as a module id or a file URL.
    #[error("{} is not a usable module path", .0.display())]
    ModulePath(PathBuf),
    /// An import could not be resolved.
    #[error("cannot resolve \"{specifier}\" from {importer}: {reason}")]
    Resolve {
        /// The import specifier.
        specifier: String,
        /// The module that imports it.
        importer: String,
        /// The resolver's explanation.
        reason: String,
    },
    /// A module does not parse or cannot be transformed.
    #[error("{id}: {message}")]
    Transform {
        /// The module.
        id: String,
        /// The diagnostics.
        message: String,
    },
    /// The host's compiler rejected a module.
    #[error("{0}")]
    Compile(String),
    /// The host never answered a compile request.
    #[error("{0}: the compiler did not answer")]
    CompileTimeout(String),
    /// A dependency was fetched, which the host imports itself.
    #[error("{0} is a dependency: the host imports it itself")]
    Dependency(String),
    /// The pipe to the host failed.
    #[error("cannot write to the host: {0}")]
    Host(std::io::Error),
    /// A message could not be encoded.
    #[error("cannot encode a message: {0}")]
    Encode(#[from] serde_json::Error),
    /// File watching failed.
    #[error("file watching failed: {0}")]
    Watch(#[from] notify::Error),
}

impl Error {
    /// A failure to read `path`.
    pub(crate) fn file(path: &Path, source: std::io::Error) -> Self {
        Self::File {
            path: path.to_path_buf(),
            source,
        }
    }
}
