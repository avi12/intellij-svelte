//! Video thumbnails, for the previews an editor shows of a video file: the picture at a time as
//! PNG, plus the video's size, length and codec. The decoding, the sniff and the cache are
//! `video-preview`; this is the binding, so a second addon binds the same call the same way.

use std::path::Path;

use napi::bindgen_prelude::{Object, Uint8Array};
use napi::{Env, Result, Status};
use napi_derive::napi;
use video_preview::Thumbnail;

use crate::background::run;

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

impl From<Thumbnail> for VideoThumbnail {
    fn from(thumbnail: Thumbnail) -> Self {
        Self {
            png: Uint8Array::from(thumbnail.png),
            width: thumbnail.width,
            height: thumbnail.height,
            video_width: thumbnail.video_width,
            video_height: thumbnail.video_height,
            duration_millis: thumbnail.duration_millis,
            codec: thumbnail.codec,
            expected_extension: thumbnail.expected_extension,
        }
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
        video_preview::thumbnail(Path::new(&path), at_millis, max_edge)
            .map(VideoThumbnail::from)
            .map_err(|failure| napi::Error::new(Status::GenericFailure, failure.message()))
    })
}
