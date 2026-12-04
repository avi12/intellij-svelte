//! How a step's refusal reaches JavaScript: a thrown `Error` with the step's own message.

use std::fmt::Display;

use napi::{Error, Result};

/// The step's result as the addon returns it.
pub(crate) fn answer<T, E: Display>(result: std::result::Result<T, E>) -> Result<T> {
    result.map_err(|error| Error::from_reason(error.to_string()))
}
