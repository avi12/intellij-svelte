//! Errors as the web names them: JavaScript reads the name off the front of the message.

use std::fmt::Display;

use napi::{Error, Status};

/// The `DOMException` names the device APIs reject with.
#[derive(Clone, Copy)]
pub(crate) enum ErrorName {
    InvalidState,
    Network,
    NotAllowed,
    NotFound,
    NotReadable,
    NotSupported,
}

impl ErrorName {
    const fn as_str(self) -> &'static str {
        match self {
            Self::InvalidState => "InvalidStateError",
            Self::Network => "NetworkError",
            Self::NotAllowed => "NotAllowedError",
            Self::NotFound => "NotFoundError",
            Self::NotReadable => "NotReadableError",
            Self::NotSupported => "NotSupportedError",
        }
    }

    pub(crate) fn error(self, detail: impl Display) -> Error {
        Error::new(
            Status::GenericFailure,
            format!("{}: {detail}", self.as_str()),
        )
    }
}

/// The error of a handle used after `close`.
pub(crate) fn closed() -> Error {
    ErrorName::InvalidState.error("the device is closed")
}
