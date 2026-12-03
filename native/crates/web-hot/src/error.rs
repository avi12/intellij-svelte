//! What can go wrong, as the terminal says it.

use std::path::PathBuf;

/// The failures of the server.
#[derive(Debug, thiserror::Error)]
pub(crate) enum Error {
    /// The command line cannot be honoured.
    #[error("{0}")]
    Usage(String),
    /// A file or folder could not be used.
    #[error("{}: {source}", path.display())]
    File {
        /// Which.
        path: PathBuf,
        /// Why.
        source: std::io::Error,
    },
    /// The port cannot be listened on.
    #[error("cannot listen on {address}: {reason} (is another dev server on this port?)")]
    Listen {
        /// Where.
        address: String,
        /// Why.
        reason: String,
    },
    /// The core refused something.
    #[error(transparent)]
    Core(#[from] hot_core::Error),
    /// A message that is no JSON.
    #[error(transparent)]
    Json(#[from] serde_json::Error),
    /// A module that cannot be served.
    #[error("{0}")]
    Module(String),
    /// Dependencies that cannot be bundled.
    #[error("cannot bundle the dependencies: {0}")]
    Bundle(String),
    /// A part of the server that ended.
    #[error("{0} stopped")]
    Stopped(&'static str),
    /// The runtime of the bundler or the compiler did not start.
    #[error("cannot start {what}: {source}")]
    Start {
        /// What.
        what: String,
        /// Why.
        source: std::io::Error,
    },
}

/// A result of the server.
pub(crate) type Result<T> = std::result::Result<T, Error>;

impl Error {
    pub(crate) fn file(path: impl Into<PathBuf>, source: std::io::Error) -> Self {
        Self::File {
            path: path.into(),
            source,
        }
    }
}
