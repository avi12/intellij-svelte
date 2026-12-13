//! Video thumbnails, for the previews an editor shows of a video file: the picture at a time as
//! PNG, plus the video's size, length and codec. The OS decodes (Media Foundation on Windows; an
//! `ffmpeg` on the path elsewhere, when there is one), so no codec is bundled. The pipeline, the
//! content sniff and the bounded cache are `video-frames`; this is the binding.

#[cfg(windows)]
mod windows;
#[cfg(windows)]
use windows as platform;

#[cfg(not(windows))]
mod ffmpeg;
#[cfg(not(windows))]
use ffmpeg as platform;

use std::path::Path;
use std::sync::LazyLock;

use napi::bindgen_prelude::{Object, Uint8Array};
use napi::{Env, Result};
use napi_derive::napi;
use video_frames::{Preview, PreviewError, Previews};

use crate::background::run;
use crate::error::ErrorName;

static PREVIEWS: LazyLock<Previews<platform::OsDecoder>> =
    LazyLock::new(|| Previews::new(platform::OsDecoder));

/// A video's thumbnail and what is known of the video.
#[napi(object)]
pub struct VideoThumbnail {
    /// The thumbnail, PNG bytes.
    pub png: Uint8Array,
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

fn thumbnail(preview: &Preview) -> VideoThumbnail {
    VideoThumbnail {
        png: Uint8Array::from(preview.png.clone()),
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

fn rejection(error: &PreviewError) -> napi::Error {
    match error {
        PreviewError::Unreadable { .. } => ErrorName::NotFound.error(error),
        PreviewError::NotVideo { .. } | PreviewError::Unsupported { .. } => {
            ErrorName::NotSupported.error(error)
        }
        _ => ErrorName::NotReadable.error(error),
    }
}

/// The thumbnail of the video at `path`, at `at_millis` from its start and no larger than
/// `max_edge` pixels on its longer side. Runs off the JavaScript thread and caches by file,
/// modification time and time, so an edit of the file makes a new picture and a repeat is free.
#[napi(ts_return_type = "Promise<VideoThumbnail>")]
pub fn video_thumbnail(
    env: Env,
    path: String,
    at_millis: u32,
    max_edge: u32,
) -> Result<Object<'static>> {
    run(env, move || {
        PREVIEWS
            .preview(Path::new(&path), u64::from(at_millis), max_edge)
            .map(|preview| thumbnail(&preview))
            .map_err(|error| rejection(&error))
    })
}
