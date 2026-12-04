//! What a build step reports when it cannot go on.

/// Why a build step stopped.
#[derive(Debug, thiserror::Error)]
pub enum Error {
    /// What the TypeScript step throws, word for word: a mistake in the plugin's own files.
    #[error("{0}")]
    Build(String),
    /// The JSON handed to an entry function, or a file it reads, is not JSON of the expected shape.
    #[error("{0}")]
    Json(#[from] serde_json::Error),
}

/// The result of a build step.
pub type Result<T> = std::result::Result<T, Error>;

/// Reads the JSON input of an entry function.
pub(crate) fn from_json<'de, T: serde::Deserialize<'de>>(input: &'de str) -> Result<T> {
    Ok(serde_json::from_str(input)?)
}

/// Writes the JSON output of an entry function.
pub(crate) fn to_json<T: serde::Serialize>(output: &T) -> Result<String> {
    Ok(serde_json::to_string(output)?)
}
