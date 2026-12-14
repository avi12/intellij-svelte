//! How large a picture says it is, read from its header (or an SVG's root element) and never
//! decoded. Every picture kind the sniffer knows that a preview shows has a reader here.

use crate::kind::MediaKind;
use crate::sniff_bytes;
use crate::svg::root_tag;

/// A picture's size in pixels, as its header says (an SVG's may be fractional).
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ImageSize {
    /// Pixels across.
    pub width: f64,
    /// Pixels down.
    pub height: f64,
}

/// Where a PNG's `IHDR` keeps the width, then the height (big-endian `u32`).
const PNG_SIZE_AT: (usize, usize) = (16, 20);
/// Where a GIF's screen descriptor keeps the width, then the height (little-endian `u16`).
const GIF_SIZE_AT: (usize, usize) = (6, 8);
/// Where a BMP's info header starts with its own length.
const BMP_HEADER_AT: usize = 14;
/// The length of the oldest BMP header (`BITMAPCOREHEADER`), whose sizes are `u16`.
const BMP_CORE_HEADER_LEN: u32 = 12;
/// Where a BMP keeps the width, then the height (a negative height draws top down).
const BMP_SIZE_AT: (usize, usize) = (18, 22);
/// Where a `WebP`'s first chunk names its encoding.
const WEBP_CHUNK_AT: usize = 12;
/// Where a lossy `WebP` keeps the width, then the height (14 bits each, little-endian).
const WEBP_LOSSY_SIZE_AT: (usize, usize) = (26, 28);
/// The bits of a lossy `WebP` size that count; the rest scale.
const WEBP_LOSSY_MASK: u16 = 0x3fff;
/// Where a lossless `WebP` packs the width less one and the height less one (14 bits each).
const WEBP_LOSSLESS_SIZE_AT: usize = 21;
/// How many bits each lossless `WebP` size takes.
const WEBP_LOSSLESS_BITS: u32 = 14;
/// Where an extended `WebP` keeps the width less one, then the height less one (24 bits each).
const WEBP_EXTENDED_SIZE_AT: (usize, usize) = (24, 27);
/// Where an ICO or CUR counts its pictures, and where the first entry starts.
const ICO_COUNT_AT: usize = 4;
const ICO_ENTRIES_AT: usize = 6;
/// How long one ICO directory entry is.
const ICO_ENTRY_LEN: usize = 16;
/// What an ICO entry's 0 width or height means.
const ICO_ZERO_MEANS: u32 = 256;
/// Where a JPEG's first segment starts, after its start-of-image marker.
const JPEG_SEGMENTS_AT: usize = 2;
/// Where a JPEG frame header keeps the height, then the width, after its marker.
const JPEG_SIZE_AFTER: (usize, usize) = (5, 7);
/// The markers that start a frame (`SOF0` to `SOF15`), less those that are no frame.
const JPEG_FRAMES: std::ops::RangeInclusive<u8> = 0xc0..=0xcf;
const JPEG_NOT_FRAMES: [u8; 3] = [0xc4, 0xc8, 0xcc];
/// The markers that carry no length.
const JPEG_STANDALONE: std::ops::RangeInclusive<u8> = 0xd0..=0xd9;
const JPEG_MARKER_START: u8 = 0xff;

/// How large the picture in `bytes` (the start of the file, or all of it) says it is; `None` for
/// a kind with no size in its header (video, AVIF, HEIC, TIFF), an SVG with no absolute size, or
/// a header too short. Unlike sniffing, all of `bytes` is read: a JPEG's frame header can follow
/// kilobytes of metadata.
///
/// ```
/// let mut png = vec![0x89, b'P', b'N', b'G', 13, 10, 26, 10, 0, 0, 0, 13];
/// png.extend_from_slice(b"IHDR");
/// png.extend_from_slice(&64_u32.to_be_bytes());
/// png.extend_from_slice(&32_u32.to_be_bytes());
/// let size = media_sniff::image_size(&png).map(|size| (size.width, size.height));
/// assert_eq!(size, Some((64.0, 32.0)));
/// ```
#[must_use]
pub fn image_size(bytes: &[u8]) -> Option<ImageSize> {
    let (width, height) = match sniff_bytes(bytes)? {
        MediaKind::Png => (be_u32(bytes, PNG_SIZE_AT.0)?, be_u32(bytes, PNG_SIZE_AT.1)?),
        MediaKind::Gif => (
            u32::from(le_u16(bytes, GIF_SIZE_AT.0)?),
            u32::from(le_u16(bytes, GIF_SIZE_AT.1)?),
        ),
        MediaKind::Jpeg => jpeg(bytes)?,
        MediaKind::Bmp => bmp(bytes)?,
        MediaKind::Webp => webp(bytes)?,
        MediaKind::Ico => ico(bytes)?,
        MediaKind::Svg => return svg(bytes),
        MediaKind::Avif
        | MediaKind::Heic
        | MediaKind::Tiff
        | MediaKind::Mp4
        | MediaKind::M4v
        | MediaKind::Mov
        | MediaKind::Webm
        | MediaKind::Matroska
        | MediaKind::Avi
        | MediaKind::Ogg => return None,
    };
    positive(f64::from(width), f64::from(height))
}

fn positive(width: f64, height: f64) -> Option<ImageSize> {
    (width > 0.0 && height > 0.0).then_some(ImageSize { width, height })
}

fn array<const LEN: usize>(bytes: &[u8], offset: usize) -> Option<[u8; LEN]> {
    bytes.get(offset..offset.checked_add(LEN)?)?.try_into().ok()
}

fn be_u16(bytes: &[u8], offset: usize) -> Option<u16> {
    array(bytes, offset).map(u16::from_be_bytes)
}

fn le_u16(bytes: &[u8], offset: usize) -> Option<u16> {
    array(bytes, offset).map(u16::from_le_bytes)
}

fn be_u32(bytes: &[u8], offset: usize) -> Option<u32> {
    array(bytes, offset).map(u32::from_be_bytes)
}

fn le_u32(bytes: &[u8], offset: usize) -> Option<u32> {
    array(bytes, offset).map(u32::from_le_bytes)
}

fn le_u24(bytes: &[u8], offset: usize) -> Option<u32> {
    let [low, middle, high] = array(bytes, offset)?;
    Some(u32::from_le_bytes([low, middle, high, 0]))
}

fn jpeg(bytes: &[u8]) -> Option<(u32, u32)> {
    let mut offset = JPEG_SEGMENTS_AT;
    loop {
        let is_marker = *bytes.get(offset)? == JPEG_MARKER_START;
        if !is_marker {
            return None;
        }
        let marker = *bytes.get(offset.checked_add(1)?)?;
        let is_frame = JPEG_FRAMES.contains(&marker) && !JPEG_NOT_FRAMES.contains(&marker);
        if is_frame {
            let height = be_u16(bytes, offset.checked_add(JPEG_SIZE_AFTER.0)?)?;
            let width = be_u16(bytes, offset.checked_add(JPEG_SIZE_AFTER.1)?)?;
            return Some((u32::from(width), u32::from(height)));
        }
        let is_standalone = marker == JPEG_MARKER_START || JPEG_STANDALONE.contains(&marker);
        let skipped = if is_standalone {
            // A fill byte or a marker with no length
            1
        } else {
            2 + usize::from(be_u16(bytes, offset.checked_add(2)?)?)
        };
        offset = offset.checked_add(skipped)?;
    }
}

fn bmp(bytes: &[u8]) -> Option<(u32, u32)> {
    let is_core_header = le_u32(bytes, BMP_HEADER_AT)? == BMP_CORE_HEADER_LEN;
    if is_core_header {
        // The core header keeps both sizes as u16, one after the other
        let width = le_u16(bytes, BMP_SIZE_AT.0)?;
        let height = le_u16(bytes, BMP_SIZE_AT.0 + 2)?;
        return Some((u32::from(width), u32::from(height)));
    }
    let width = i32::from_le_bytes(array(bytes, BMP_SIZE_AT.0)?);
    let height = i32::from_le_bytes(array(bytes, BMP_SIZE_AT.1)?);
    Some((width.unsigned_abs(), height.unsigned_abs()))
}

fn webp(bytes: &[u8]) -> Option<(u32, u32)> {
    let chunk: [u8; 4] = array(bytes, WEBP_CHUNK_AT)?;
    match &chunk {
        b"VP8 " => Some((
            u32::from(le_u16(bytes, WEBP_LOSSY_SIZE_AT.0)? & WEBP_LOSSY_MASK),
            u32::from(le_u16(bytes, WEBP_LOSSY_SIZE_AT.1)? & WEBP_LOSSY_MASK),
        )),
        b"VP8L" => {
            let packed = le_u32(bytes, WEBP_LOSSLESS_SIZE_AT)?;
            let mask = (1 << WEBP_LOSSLESS_BITS) - 1;
            Some((
                (packed & mask) + 1,
                ((packed >> WEBP_LOSSLESS_BITS) & mask) + 1,
            ))
        }
        b"VP8X" => Some((
            le_u24(bytes, WEBP_EXTENDED_SIZE_AT.0)? + 1,
            le_u24(bytes, WEBP_EXTENDED_SIZE_AT.1)? + 1,
        )),
        _ => None,
    }
}

/// The largest picture of an icon or cursor file.
fn ico(bytes: &[u8]) -> Option<(u32, u32)> {
    let count = usize::from(le_u16(bytes, ICO_COUNT_AT)?);
    let side = |byte: u8| match byte {
        0 => ICO_ZERO_MEANS,
        _ => u32::from(byte),
    };
    (0..count)
        .map_while(|index| {
            let offset = ICO_ENTRIES_AT.checked_add(index.checked_mul(ICO_ENTRY_LEN)?)?;
            let [width, height] = array(bytes, offset)?;
            Some((side(width), side(height)))
        })
        .max_by_key(|(width, height)| u64::from(*width) * u64::from(*height))
}

/// The size an SVG's root element gives in `width` and `height` (plain or `px`), a missing one
/// taken from the shape of its `viewBox`, or the `viewBox` alone.
fn svg(bytes: &[u8]) -> Option<ImageSize> {
    let tag = std::str::from_utf8(root_tag(bytes)?).ok()?;
    let width = attribute(tag, "width").and_then(pixels);
    let height = attribute(tag, "height").and_then(pixels);
    let view = attribute(tag, "viewBox").and_then(view_box_size);
    let (width, height) = match (width, height, view) {
        (Some(width), Some(height), _) => (width, height),
        (Some(width), None, Some((view_width, view_height))) => {
            (width, width * view_height / view_width)
        }
        (None, Some(height), Some((view_width, view_height))) => {
            (height * view_width / view_height, height)
        }
        (None, None, Some(view)) => view,
        _ => return None,
    };
    positive(width, height)
}

/// The value of `name="..."` (or single-quoted) in a start tag, where `name` is a whole name.
fn attribute<'tag>(tag: &'tag str, name: &str) -> Option<&'tag str> {
    let mut rest = tag;
    loop {
        let found = rest.find(name)?;
        let before = rest.get(..found)?.chars().next_back();
        let after = rest.get(found + name.len()..)?.trim_start();
        rest = rest.get(found + name.len()..)?;
        let is_whole = before.is_some_and(char::is_whitespace);
        let Some(value) = after.strip_prefix('=').filter(|_| is_whole) else {
            continue;
        };
        let value = value.trim_start();
        let quote = value
            .chars()
            .next()
            .filter(|quote| matches!(quote, '"' | '\''))?;
        let inner = value.get(1..)?;
        return inner.find(quote).and_then(|end| inner.get(..end));
    }
}

/// A length in pixels: a plain number or one in `px`; a percentage or another unit has no size.
fn pixels(value: &str) -> Option<f64> {
    let value = value.trim();
    value
        .strip_suffix("px")
        .unwrap_or(value)
        .trim_end()
        .parse()
        .ok()
}

fn view_box_size(value: &str) -> Option<(f64, f64)> {
    let numbers: Vec<f64> = value
        .split(|character: char| character.is_whitespace() || character == ',')
        .filter(|part| !part.is_empty())
        .map(str::parse)
        .collect::<Result<_, _>>()
        .ok()?;
    let [_, _, width, height] = numbers.as_slice() else {
        return None;
    };
    let (width, height) = (*width, *height);
    (width > 0.0 && height > 0.0).then_some((width, height))
}

#[cfg(test)]
mod tests;
