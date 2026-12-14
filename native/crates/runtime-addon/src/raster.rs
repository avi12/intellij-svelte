//! Raster pictures the IDE's JVM cannot decode (WebP), redrawn as PNG before they cross to the
//! host, so a picture is drawn whatever format a plugin sends it in.

use std::io::Cursor;

use image::ImageFormat;
use napi::bindgen_prelude::Buffer;
use napi_derive::napi;

/// The picture in `bytes` (any format the addon decodes, told by its content) encoded as PNG;
/// `null` when the bytes are no picture it can read.
#[napi]
#[must_use]
pub fn raster_to_png(bytes: &[u8]) -> Option<Buffer> {
    to_png(bytes).map(Buffer::from)
}

fn to_png(bytes: &[u8]) -> Option<Vec<u8>> {
    let picture = image::load_from_memory(bytes).ok()?;
    let mut png = Cursor::new(Vec::new());
    picture.write_to(&mut png, ImageFormat::Png).ok()?;
    Some(png.into_inner())
}

#[cfg(test)]
mod tests {
    use crate::raster::to_png;
    use image::{ImageFormat, Rgba, RgbaImage};
    use std::io::Cursor;

    const WIDTH: u32 = 3;
    const HEIGHT: u32 = 2;
    const RED: Rgba<u8> = Rgba([u8::MAX, 0, 0, u8::MAX]);
    const PNG_SIGNATURE: &[u8] = b"\x89PNG\r\n\x1a\n";

    #[test]
    fn redraws_a_webp_as_png_of_the_same_size() {
        let mut webp = Cursor::new(Vec::new());
        RgbaImage::from_pixel(WIDTH, HEIGHT, RED)
            .write_to(&mut webp, ImageFormat::WebP)
            .unwrap();
        let png = to_png(webp.get_ref()).unwrap();
        assert!(png.starts_with(PNG_SIGNATURE));
        let decoded = image::load_from_memory(&png).unwrap();
        assert_eq!((decoded.width(), decoded.height()), (WIDTH, HEIGHT));
    }

    #[test]
    fn bytes_that_are_no_picture_are_none() {
        assert!(to_png(b"not a picture").is_none());
    }
}
