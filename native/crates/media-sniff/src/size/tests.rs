use super::*;

const PNG_MAGIC: [u8; 8] = [0x89, b'P', b'N', b'G', 13, 10, 26, 10];
/// The data length of a PNG's IHDR chunk
const PNG_IHDR_LEN: u32 = 13;
/// The bytes between a BMP's "BM" and its info header: file size, reserved and pixel offset
const BMP_FILE_HEADER_REST: usize = 12;
/// The length of BITMAPINFOHEADER, the info header most BMPs carry
const BMP_INFO_HEADER_LEN: u32 = 40;
const JPEG_START: [u8; 2] = [0xff, 0xd8];
const JPEG_MARKER: u8 = 0xff;
const JPEG_APP1: u8 = 0xe1;
const JPEG_BASELINE_FRAME: u8 = 0xc0;
const JPEG_PROGRESSIVE_FRAME: u8 = 0xc2;
const JPEG_FRAME_LEN: u16 = 17;
const JPEG_PRECISION: u8 = 8;
const JPEG_METADATA_LEN: usize = 0x1000;
/// A RIFF chunk's size field
const WEBP_CHUNK_SIZE_LEN: usize = 4;
/// The chunk size and the frame tag before a lossy frame's start code
const WEBP_LOSSY_GAP: usize = 7;
const WEBP_LOSSY_START: [u8; 3] = [0x9d, 0x01, 0x2a];
/// A lossy frame's upscale bits, which sit above the 14 size bits
const WEBP_LOSSY_SCALE: u16 = 1 << 14;
const WEBP_LOSSLESS_SIGNATURE: u8 = 0x2f;
/// The chunk size and the flags before an extended frame's canvas size
const WEBP_EXTENDED_GAP: usize = 8;
const U24_LEN: usize = 3;
const ICO_KIND: u8 = 1;
const CUR_KIND: u8 = 2;
const SMALL_ICON: u8 = 16;
const LARGE_ICON: u8 = 32;
const WIDTH: u16 = 64;
const HEIGHT: u16 = 32;
const VIEW_WIDTH: u16 = 24;
const VIEW_HEIGHT: u16 = 12;

fn size(bytes: &[u8]) -> Option<(f64, f64)> {
    image_size(bytes).map(|found| (found.width, found.height))
}

fn sized(width: impl Into<f64>, height: impl Into<f64>) -> (f64, f64) {
    (width.into(), height.into())
}

fn png(width: u32, height: u32) -> Vec<u8> {
    let mut bytes = PNG_MAGIC.to_vec();
    bytes.extend_from_slice(&PNG_IHDR_LEN.to_be_bytes());
    bytes.extend_from_slice(b"IHDR");
    bytes.extend_from_slice(&width.to_be_bytes());
    bytes.extend_from_slice(&height.to_be_bytes());
    bytes
}

fn gif(width: u16, height: u16) -> Vec<u8> {
    let mut bytes = b"GIF89a".to_vec();
    bytes.extend_from_slice(&width.to_le_bytes());
    bytes.extend_from_slice(&height.to_le_bytes());
    bytes
}

/// A JPEG whose frame follows a metadata segment of `metadata_len` bytes, none when 0
fn jpeg(metadata_len: usize, frame: u8) -> Vec<u8> {
    let mut bytes = JPEG_START.to_vec();
    let has_metadata = metadata_len > 0;
    if has_metadata {
        bytes.extend_from_slice(&[JPEG_MARKER, JPEG_APP1]);
        bytes.extend_from_slice(&u16::try_from(metadata_len + 2).unwrap().to_be_bytes());
        bytes.extend(std::iter::repeat_n(0, metadata_len));
    }
    bytes.extend_from_slice(&[JPEG_MARKER, frame]);
    bytes.extend_from_slice(&JPEG_FRAME_LEN.to_be_bytes());
    bytes.push(JPEG_PRECISION);
    bytes.extend_from_slice(&HEIGHT.to_be_bytes());
    bytes.extend_from_slice(&WIDTH.to_be_bytes());
    bytes
}

fn bmp(width: i32, height: i32) -> Vec<u8> {
    let mut bytes = b"BM".to_vec();
    bytes.extend_from_slice(&[0; BMP_FILE_HEADER_REST]);
    bytes.extend_from_slice(&BMP_INFO_HEADER_LEN.to_le_bytes());
    bytes.extend_from_slice(&width.to_le_bytes());
    bytes.extend_from_slice(&height.to_le_bytes());
    bytes
}

fn webp(chunk: [u8; 4], body: &[u8]) -> Vec<u8> {
    let mut bytes = b"RIFF\0\0\0\0WEBP".to_vec();
    bytes.extend_from_slice(&chunk);
    bytes.extend_from_slice(body);
    bytes
}

fn ico(kind: u8, entries: &[(u8, u8)]) -> Vec<u8> {
    let mut bytes = vec![0, 0, kind, 0];
    bytes.extend_from_slice(&u16::try_from(entries.len()).unwrap().to_le_bytes());
    for (width, height) in entries {
        let mut entry = [0; ICO_ENTRY_LEN];
        entry[0] = *width;
        entry[1] = *height;
        bytes.extend_from_slice(&entry);
    }
    bytes
}

#[test]
fn reads_png_and_gif_headers() {
    let png_bytes = png(u32::from(WIDTH), u32::from(HEIGHT));
    assert_eq!(size(&png_bytes), Some(sized(WIDTH, HEIGHT)));
    assert_eq!(size(&gif(WIDTH, HEIGHT)), Some(sized(WIDTH, HEIGHT)));
}

#[test]
fn finds_the_jpeg_frame_after_its_metadata() {
    let after_metadata = jpeg(JPEG_METADATA_LEN, JPEG_BASELINE_FRAME);
    assert_eq!(size(&after_metadata), Some(sized(WIDTH, HEIGHT)));
    let progressive = jpeg(0, JPEG_PROGRESSIVE_FRAME);
    assert_eq!(size(&progressive), Some(sized(WIDTH, HEIGHT)));
}

#[test]
fn reads_a_bmp_drawn_either_way_up() {
    let (width, height) = (i32::from(WIDTH), i32::from(HEIGHT));
    assert_eq!(size(&bmp(width, height)), Some(sized(WIDTH, HEIGHT)));
    assert_eq!(size(&bmp(width, -height)), Some(sized(WIDTH, HEIGHT)));
}

#[test]
fn reads_every_webp_encoding() {
    let mut lossy = vec![0; WEBP_LOSSY_GAP];
    lossy.extend_from_slice(&WEBP_LOSSY_START);
    lossy.extend_from_slice(&(WIDTH | WEBP_LOSSY_SCALE).to_le_bytes());
    lossy.extend_from_slice(&HEIGHT.to_le_bytes());
    assert_eq!(size(&webp(*b"VP8 ", &lossy)), Some(sized(WIDTH, HEIGHT)));

    let packed = u32::from(WIDTH - 1) | (u32::from(HEIGHT - 1) << WEBP_LOSSLESS_BITS);
    let mut lossless = vec![0; WEBP_CHUNK_SIZE_LEN];
    lossless.push(WEBP_LOSSLESS_SIGNATURE);
    lossless.extend_from_slice(&packed.to_le_bytes());
    assert_eq!(size(&webp(*b"VP8L", &lossless)), Some(sized(WIDTH, HEIGHT)));

    let mut extended = vec![0; WEBP_EXTENDED_GAP];
    extended.extend_from_slice(&u32::from(WIDTH - 1).to_le_bytes()[..U24_LEN]);
    extended.extend_from_slice(&u32::from(HEIGHT - 1).to_le_bytes()[..U24_LEN]);
    assert_eq!(size(&webp(*b"VP8X", &extended)), Some(sized(WIDTH, HEIGHT)));
}

#[test]
fn takes_the_largest_icon_or_cursor_picture() {
    let icons = [(SMALL_ICON, SMALL_ICON), (0, 0), (LARGE_ICON, LARGE_ICON)];
    let largest = f64::from(ICO_ZERO_MEANS);
    assert_eq!(size(&ico(ICO_KIND, &icons)), Some((largest, largest)));
    let cursor = ico(CUR_KIND, &[(LARGE_ICON, LARGE_ICON)]);
    assert_eq!(size(&cursor), Some(sized(LARGE_ICON, LARGE_ICON)));
}

#[test]
fn reads_an_svg_size_or_its_view_box() {
    let sized_svg = format!(
        r#"<?xml version="1.0"?><svg stroke-width="9" width="{WIDTH}px" height='{HEIGHT}'>"#
    );
    assert_eq!(size(sized_svg.as_bytes()), Some(sized(WIDTH, HEIGHT)));
    let view = format!(
        r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {VIEW_WIDTH} {VIEW_HEIGHT}"/>"#
    );
    assert_eq!(size(view.as_bytes()), Some(sized(VIEW_WIDTH, VIEW_HEIGHT)));
    let half = format!(r#"<svg width="{WIDTH}" viewBox="0,0,{VIEW_WIDTH},{VIEW_HEIGHT}">"#);
    let scaled_height = f64::from(WIDTH) / f64::from(VIEW_WIDTH) * f64::from(VIEW_HEIGHT);
    assert_eq!(
        size(half.as_bytes()),
        Some((f64::from(WIDTH), scaled_height))
    );
    assert_eq!(size(br#"<svg width="100%" height="100%">"#), None);
}

#[test]
fn has_no_size_for_video_or_a_short_header() {
    assert_eq!(size(&PNG_MAGIC), None);
    assert_eq!(size(&png(0, u32::from(HEIGHT))), None);
    assert_eq!(size(b"OggS\0\0\0\0"), None);
}
