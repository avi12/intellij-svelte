//! The thumbnail pipeline: sniff, decode, limit, shrink, encode, cache.

use std::fs;
use std::path::Path;
use std::sync::Arc;

use image::codecs::png::PngEncoder;
use image::imageops::{self, FilterType};
use image::{ExtendedColorType, ImageEncoder, RgbaImage};
use media_sniff::{ExtensionMismatch, MediaClass, Sniffed};

use crate::cache::{Cache, Key};
use crate::decoder::{FrameDecoder, FrameRequest, RawFrame, VideoInfo};
use crate::error::PreviewError;

const BYTES_PER_PIXEL: u32 = 4;

/// A thumbnail and what is known of its video.
#[derive(Clone, Debug)]
pub struct Preview {
    /// The thumbnail, PNG bytes.
    pub png: Vec<u8>,
    /// Pixels across the thumbnail.
    pub width: u32,
    /// Pixels down the thumbnail.
    pub height: u32,
    /// The video's own size, length and codec.
    pub info: VideoInfo,
    /// Set when the file's extension names another format than its content.
    pub mismatch: Option<ExtensionMismatch>,
}

/// Makes thumbnails with one decoder and remembers them.
pub struct Previews<D> {
    decoder: D,
    cache: Cache,
}

impl<D: FrameDecoder> Previews<D> {
    /// Thumbnails made by `decoder`, with an empty cache.
    pub fn new(decoder: D) -> Self {
        Self {
            decoder,
            cache: Cache::default(),
        }
    }

    /// The thumbnail of the video at `path`, no larger than `max_edge` pixels on its longer side,
    /// at `at_millis` from the start. Blocking: call it off the editor's thread.
    pub fn preview(
        &self,
        path: &Path,
        at_millis: u64,
        max_edge: u32,
    ) -> Result<Arc<Preview>, PreviewError> {
        let unreadable = |error: std::io::Error| PreviewError::Unreadable {
            path: path.to_path_buf(),
            reason: error.to_string(),
        };
        let metadata = fs::metadata(path).map_err(unreadable)?;
        let key = Key {
            path: path.to_path_buf(),
            modified: metadata.modified().ok(),
            bytes: metadata.len(),
            at_millis,
            edge: max_edge,
        };
        if let Some(hit) = self.cache.get(&key) {
            return Ok(hit);
        }
        let mismatch = Self::check_video(path)?;
        let decoded = self
            .decoder
            .decode(path, FrameRequest { at_millis })
            .map_err(|reason| PreviewError::Unsupported {
                path: path.to_path_buf(),
                reason,
            })?;
        let preview = Arc::new(Self::build(
            path,
            decoded.frame,
            decoded.info,
            max_edge,
            mismatch,
        )?);
        self.cache.insert(key, Arc::clone(&preview));
        Ok(preview)
    }

    fn check_video(path: &Path) -> Result<Option<ExtensionMismatch>, PreviewError> {
        let not_video = |found| PreviewError::NotVideo {
            path: path.to_path_buf(),
            found,
        };
        let sniffed = media_sniff::sniff_file(path).map_err(|error| PreviewError::Unreadable {
            path: path.to_path_buf(),
            reason: error.to_string(),
        })?;
        let Some(Sniffed { kind, mismatch }) = sniffed else {
            return Err(not_video(None));
        };
        let is_video = kind.class() == MediaClass::Video;
        if !is_video {
            return Err(not_video(Some(kind)));
        }
        Ok(mismatch)
    }

    fn build(
        path: &Path,
        frame: RawFrame,
        info: VideoInfo,
        max_edge: u32,
        mismatch: Option<ExtensionMismatch>,
    ) -> Result<Preview, PreviewError> {
        let too_large = || PreviewError::TooLarge {
            path: path.to_path_buf(),
            width: frame.width,
            height: frame.height,
        };
        if !media_sniff::is_within_limits(frame.width, frame.height) {
            return Err(too_large());
        }
        let expected =
            u64::from(frame.width) * u64::from(frame.height) * u64::from(BYTES_PER_PIXEL);
        let has_all_pixels = u64::try_from(frame.rgba.len()).is_ok_and(|actual| actual == expected);
        let image = RgbaImage::from_raw(frame.width, frame.height, frame.rgba)
            .filter(|_| has_all_pixels)
            .ok_or_else(|| PreviewError::Unsupported {
                path: path.to_path_buf(),
                reason: "the decoder returned a picture that does not match its size".to_owned(),
            })?;
        let image = shrink(image, max_edge);
        let (width, height) = image.dimensions();
        let mut png = Vec::new();
        PngEncoder::new(&mut png)
            .write_image(image.as_raw(), width, height, ExtendedColorType::Rgba8)
            .map_err(|error| PreviewError::Encode {
                path: path.to_path_buf(),
                reason: error.to_string(),
            })?;
        Ok(Preview {
            png,
            width,
            height,
            info,
            mismatch,
        })
    }
}

fn shrink(image: RgbaImage, max_edge: u32) -> RgbaImage {
    let (width, height) = image.dimensions();
    let longest = width.max(height);
    let is_small_enough = max_edge == 0 || longest <= max_edge;
    if is_small_enough {
        return image;
    }
    let scaled = |side: u32| {
        let value = u64::from(side) * u64::from(max_edge) / u64::from(longest);
        u32::try_from(value).unwrap_or(1).max(1)
    };
    imageops::resize(&image, scaled(width), scaled(height), FilterType::Triangle)
}
