//! What a theme step reports when it cannot go on.

/// Why a theme step stopped.
#[derive(Debug, thiserror::Error)]
pub enum Error {
    /// A mistake in the theme's own files, in the words the TypeScript build uses.
    #[error("{0}")]
    Build(String),
    /// The JSON handed to an entry function is not JSON of the expected shape.
    #[error("{0}")]
    Json(#[from] serde_json::Error),
}

/// The result of a theme step.
pub type Result<T> = std::result::Result<T, Error>;
