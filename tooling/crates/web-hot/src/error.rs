//! What can go wrong, as the terminal says it.

/// The failures of the server.
#[derive(Debug, thiserror::Error)]
pub(crate) enum Error {
    /// The command line cannot be honoured.
    #[error("{0}")]
    Usage(String),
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
