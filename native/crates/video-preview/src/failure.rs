//! Why a thumbnail failed, named as the web names it.

use std::fmt;

use video_frames::PreviewError;

/// Which `DOMException` a failure is, the name an error message starts with.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[non_exhaustive]
pub enum FailureKind {
    /// The file does not exist or cannot be opened.
    NotFound,
    /// The content is no video, or the system has no decoder for it.
    NotSupported,
    /// The file is a video the system could not read or encode.
    NotReadable,
}

impl FailureKind {
    /// The `DOMException` name: `NotFoundError`, `NotSupportedError` or `NotReadableError`.
    #[must_use]
    pub const fn dom_name(self) -> &'static str {
        match self {
            Self::NotFound => "NotFoundError",
            Self::NotSupported => "NotSupportedError",
            Self::NotReadable => "NotReadableError",
        }
    }
}

/// A failed thumbnail: its kind and the sentence that names the file and the fix.
#[derive(Debug)]
pub struct Failure {
    /// Which error the web would raise.
    pub kind: FailureKind,
    /// What went wrong and what to do, with no name in front.
    pub detail: String,
}

impl Failure {
    /// The message an addon rejects with: the name, a colon and the detail, which the JavaScript
    /// side turns back into a `DOMException`.
    #[must_use]
    pub fn message(&self) -> String {
        format!("{}: {}", self.kind.dom_name(), self.detail)
    }
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str(&self.message())
    }
}

impl std::error::Error for Failure {}

impl From<&PreviewError> for Failure {
    fn from(error: &PreviewError) -> Self {
        let kind = match error {
            PreviewError::Unreadable { .. } => FailureKind::NotFound,
            PreviewError::NotVideo { .. } | PreviewError::Unsupported { .. } => {
                FailureKind::NotSupported
            }
            _ => FailureKind::NotReadable,
        };
        Self {
            kind,
            detail: error.to_string(),
        }
    }
}
