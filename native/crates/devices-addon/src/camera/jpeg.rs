//! Motion JPEG for `MediaRecorder`: one picture to one JPEG, off the JavaScript thread.

#![expect(
    clippy::needless_pass_by_value,
    reason = "a JavaScript value reaches Rust only as an owned one"
)]

use image::codecs::jpeg::JpegEncoder;
use image::ExtendedColorType;
use napi::bindgen_prelude::{Object, Uint8Array};
use napi::{Env, Result};
use napi_derive::napi;

use crate::background::run;
use crate::error::ErrorName;

const RGBA_BYTES: usize = 4;
const RGB_BYTES: usize = 3;
const MAX_QUALITY: u8 = 100;

/// Writes red-green-blue-opaque pixels as a JPEG; the opacity is dropped.
fn rgba_to_jpeg(
    rgba: &[u8],
    width: u32,
    height: u32,
    quality: u8,
) -> std::result::Result<Vec<u8>, String> {
    let pixels = usize::try_from(width)
        .ok()
        .zip(usize::try_from(height).ok())
        .and_then(|(across, down)| across.checked_mul(down))
        .ok_or("the picture is too large")?;
    let is_wrong_length = rgba.len() != pixels.saturating_mul(RGBA_BYTES);
    if is_wrong_length {
        return Err(format!(
            "{width}x{height} pixels need {} bytes, not {}",
            pixels.saturating_mul(RGBA_BYTES),
            rgba.len()
        ));
    }
    let (rgba_pixels, _) = rgba.as_chunks::<RGBA_BYTES>();
    let mut rgb = Vec::with_capacity(pixels.saturating_mul(RGB_BYTES));
    for &[red, green, blue, _] in rgba_pixels {
        rgb.extend_from_slice(&[red, green, blue]);
    }
    let mut jpeg = Vec::new();
    JpegEncoder::new_with_quality(&mut jpeg, quality.clamp(1, MAX_QUALITY))
        .encode(&rgb, width, height, ExtendedColorType::Rgb8)
        .map_err(|error| error.to_string())?;
    Ok(jpeg)
}

/// A camera picture (`rgba`, top row first) as a JPEG of `quality` 1 to 100. The pixels are copied
/// once, so the encoding runs off the JavaScript thread while the caller keeps the picture.
#[napi(ts_return_type = "Promise<Uint8Array>")]
pub fn encode_jpeg(
    env: Env,
    rgba: Uint8Array,
    width: u32,
    height: u32,
    quality: u32,
) -> Result<Object<'static>> {
    let pixels = rgba.to_vec();
    let level = u8::try_from(quality).unwrap_or(MAX_QUALITY);
    run(env, move || {
        rgba_to_jpeg(&pixels, width, height, level)
            .map(Uint8Array::from)
            .map_err(|reason| ErrorName::InvalidState.error(reason))
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    const RED: [u8; 4] = [u8::MAX, 0, 0, u8::MAX];
    const SIDE: usize = 16;
    const SIDE_PIXELS: u32 = 16;
    const QUALITY: u8 = 80;

    #[test]
    fn a_picture_becomes_a_jpeg() {
        let rgba = RED.repeat(SIDE * SIDE);
        let jpeg = rgba_to_jpeg(&rgba, SIDE_PIXELS, SIDE_PIXELS, QUALITY).unwrap();
        assert_eq!(jpeg.get(..2), Some(&[0xff, 0xd8][..]));
        assert_eq!(jpeg.last_chunk::<2>(), Some(&[0xff, 0xd9]));
    }

    #[test]
    fn a_wrong_length_is_refused() {
        assert!(rgba_to_jpeg(&[0; 7], 1, 2, QUALITY).is_err());
    }
}
