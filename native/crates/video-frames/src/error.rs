//! Why no thumbnail could be made, each in a sentence that names the file and the fix.

use std::path::PathBuf;

use media_sniff::MediaKind;

/// Why a preview failed.
#[derive(Debug, thiserror::Error)]
#[non_exhaustive]
pub enum PreviewError {
    /// The file could not be opened or read.
    #[error("cannot read the video {}: {reason}; check that the path exists and is readable", path.display())]
    Unreadable {
        /// The file.
        path: PathBuf,
        /// The system's reason.
        reason: String,
    },
    /// The content is no video, whatever the file's name says.
    #[error("{} is not a supported video{}; use an mp4, mov, m4v, webm or mkv file", path.display(), found_text(*found))]
    NotVideo {
        /// The file.
        path: PathBuf,
        /// What the content is, when it is another media.
        found: Option<MediaKind>,
    },
    /// The OS has no decoder, or none for this file's codec.
    #[error("cannot decode {}: {reason}", path.display())]
    Unsupported {
        /// The file.
        path: PathBuf,
        /// What the decoder said.
        reason: String,
    },
    /// The decoder produced a picture beyond the limits.
    #[error("{} is {width}x{height}, beyond the {} pixel limit of a preview", path.display(), media_sniff::MAX_DIMENSION)]
    TooLarge {
        /// The file.
        path: PathBuf,
        /// Pixels across.
        width: u32,
        /// Pixels down.
        height: u32,
    },
    /// The picture could not be encoded as PNG.
    #[error("cannot encode a thumbnail of {}: {reason}", path.display())]
    Encode {
        /// The file.
        path: PathBuf,
        /// The encoder's reason.
        reason: String,
    },
}

fn found_text(found: Option<MediaKind>) -> String {
    found.map_or_else(String::new, |kind| {
        format!(" (its content is {})", kind.mime())
    })
}
