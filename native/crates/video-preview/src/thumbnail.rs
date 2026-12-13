//! The thumbnail of a video file, from the process-wide cache.

use std::path::Path;
use std::sync::LazyLock;

use video_decoders::OsDecoder;
use video_frames::{Preview, Previews};

use crate::failure::Failure;

static PREVIEWS: LazyLock<Previews<OsDecoder>> = LazyLock::new(|| Previews::new(OsDecoder));

/// A video's thumbnail and what is known of the video.
#[derive(Clone, Debug)]
pub struct Thumbnail {
    /// The thumbnail, PNG bytes.
    pub png: Vec<u8>,
    /// Pixels across the thumbnail.
    pub width: u32,
    /// Pixels down the thumbnail.
    pub height: u32,
    /// Pixels across the video.
    pub video_width: u32,
    /// Pixels down the video.
    pub video_height: u32,
    /// How long it plays, in milliseconds, when the decoder says.
    pub duration_millis: Option<u32>,
    /// The codec, such as `H.264`, when the decoder says.
    pub codec: Option<String>,
    /// The extension the content should have, when the file's own names another format.
    pub expected_extension: Option<String>,
}

impl From<&Preview> for Thumbnail {
    fn from(preview: &Preview) -> Self {
        Self {
            png: preview.png.clone(),
            width: preview.width,
            height: preview.height,
            video_width: preview.info.width,
            video_height: preview.info.height,
            duration_millis: preview
                .info
                .duration_millis
                .and_then(|millis| u32::try_from(millis).ok()),
            codec: preview.info.codec.clone(),
            expected_extension: preview.mismatch.map(|found| found.expected.to_owned()),
        }
    }
}

/// The thumbnail of the video at `path`, at `at_millis` from its start and no larger than
/// `max_edge` pixels on its longer side. Cached by file, modification time, size and time, so an
/// edit of the file makes a new picture and a repeat is free. Blocking: call it off the editor's
/// thread.
pub fn thumbnail(path: &Path, at_millis: u32, max_edge: u32) -> Result<Thumbnail, Failure> {
    PREVIEWS
        .preview(path, u64::from(at_millis), max_edge)
        .map(|preview| Thumbnail::from(&*preview))
        .map_err(|error| Failure::from(&error))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::FailureKind;

    const EDGE: u32 = 64;

    #[test]
    fn a_missing_file_is_not_found() {
        let failure = thumbnail(Path::new("no/such/clip.mp4"), 0, EDGE).unwrap_err();
        assert_eq!(failure.kind, FailureKind::NotFound);
        assert!(failure.message().starts_with("NotFoundError: "));
    }

    #[test]
    fn text_named_mp4_is_not_supported() {
        let folder = tempfile::tempdir().unwrap();
        let path = folder.path().join("clip.mp4");
        std::fs::write(&path, "just words").unwrap();
        let failure = thumbnail(&path, 0, EDGE).unwrap_err();
        assert_eq!(failure.kind, FailureKind::NotSupported);
        assert!(failure.message().starts_with("NotSupportedError: "));
    }
}
