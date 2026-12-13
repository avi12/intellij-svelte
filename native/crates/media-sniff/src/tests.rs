use super::*;

const FTYP_FIXED_LEN: usize = 16;
const BRAND_LEN: usize = 4;
const JPEG_MAGIC: [u8; 4] = [0xff, 0xd8, 0xff, 0xe0];
const PNG_MAGIC: [u8; 8] = [0x89, b'P', b'N', b'G', 13, 10, 26, 10];
const BIG_FILE_FACTOR: usize = 4;

fn ftyp(brand: &[u8], compatible: &[&[u8; 4]]) -> Vec<u8> {
    let size = u32::try_from(FTYP_FIXED_LEN + compatible.len() * BRAND_LEN).unwrap();
    let mut bytes = size.to_be_bytes().to_vec();
    bytes.extend_from_slice(b"ftyp");
    bytes.extend_from_slice(brand);
    bytes.extend_from_slice(&[0; 4]);
    for item in compatible {
        bytes.extend_from_slice(*item);
    }
    bytes
}

fn kind(head: &[u8]) -> Option<MediaKind> {
    sniff_bytes(head)
}

#[test]
fn recognises_the_fixed_signatures() {
    assert_eq!(
        kind(&[0x89, b'P', b'N', b'G', 13, 10, 26, 10, 0]),
        Some(MediaKind::Png)
    );
    assert_eq!(kind(&[0xff, 0xd8, 0xff, 0xe0]), Some(MediaKind::Jpeg));
    assert_eq!(kind(b"GIF89a\x01\0"), Some(MediaKind::Gif));
    assert_eq!(kind(b"II*\0\x08\0\0\0"), Some(MediaKind::Tiff));
    assert_eq!(kind(b"OggS\0\x02"), Some(MediaKind::Ogg));
    assert_eq!(kind(&[0, 0, 1, 0, 1, 0, 16, 16]), Some(MediaKind::Ico));
    assert_eq!(kind(&[0, 0, 2, 0, 1, 0, 16, 16]), Some(MediaKind::Ico));
    assert_eq!(kind(&[0, 0, 3, 0, 1, 0, 16, 16]), None);
    let mut bmp = b"BM\x36\0\0\0\0\0\0\0\x36\0\0\0".to_vec();
    bmp.extend_from_slice(&[0; 8]);
    assert_eq!(kind(&bmp), Some(MediaKind::Bmp));
}

#[test]
fn reads_the_form_of_a_riff_file() {
    assert_eq!(kind(b"RIFF\x10\0\0\0WEBPVP8 "), Some(MediaKind::Webp));
    assert_eq!(kind(b"RIFF\x10\0\0\0AVI LIST"), Some(MediaKind::Avi));
    assert_eq!(kind(b"RIFF\x10\0\0\0WAVEfmt "), None);
}

#[test]
fn reads_the_brand_of_an_iso_file() {
    assert_eq!(kind(&ftyp(b"isom", &[b"mp42"])), Some(MediaKind::Mp4));
    assert_eq!(kind(&ftyp(b"qt  ", &[])), Some(MediaKind::Mov));
    assert_eq!(kind(&ftyp(b"M4V ", &[])), Some(MediaKind::M4v));
    assert_eq!(kind(&ftyp(b"avif", &[])), Some(MediaKind::Avif));
    assert_eq!(
        kind(&ftyp(b"mif1", &[b"miaf", b"avif"])),
        Some(MediaKind::Avif)
    );
    assert_eq!(kind(&ftyp(b"mif1", &[b"heic"])), Some(MediaKind::Heic));
    assert_eq!(kind(&ftyp(b"M4A ", &[])), None);
}

#[test]
fn tells_webm_from_matroska_by_doc_type() {
    let mut webm = vec![0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x82, 0x84];
    webm.extend_from_slice(b"webm");
    assert_eq!(kind(&webm), Some(MediaKind::Webm));
    let mut mkv = vec![0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x82, 0x88];
    mkv.extend_from_slice(b"matroska");
    assert_eq!(kind(&mkv), Some(MediaKind::Matroska));
}

#[test]
fn finds_an_svg_after_its_prolog() {
    assert_eq!(kind(b"<svg xmlns=\"x\"></svg>"), Some(MediaKind::Svg));
    let prolog =
        b"\xef\xbb\xbf\n<?xml version=\"1.0\"?>\n<!-- a <svg> -->\n<!DOCTYPE svg>\n  <svg>";
    assert_eq!(kind(prolog), Some(MediaKind::Svg));
    assert_eq!(kind(b"<svgfoo>"), None);
    assert_eq!(kind(b"<html><svg></svg></html>"), None);
    assert_eq!(kind(b"<!-- never closed"), None);
}

#[test]
fn gives_nothing_for_empty_truncated_or_other_files() {
    assert_eq!(kind(b""), None);
    assert_eq!(kind(&[0x89, b'P']), None);
    assert_eq!(kind(b"BM"), None);
    assert_eq!(kind(b"ftyp"), None);
    assert_eq!(kind(b"just some text, not a movie"), None);
    assert_eq!(kind(b"MZ\x90\0\x03"), None);
}

#[test]
fn follows_the_content_when_the_extension_lies() {
    let sniffed = sniff_with_extension(&JPEG_MAGIC, Some("png")).unwrap();
    assert_eq!(sniffed.kind, MediaKind::Jpeg);
    assert_eq!(
        sniffed.mismatch,
        Some(ExtensionMismatch { expected: "jpg" })
    );

    let mut webm = vec![0x1a, 0x45, 0xdf, 0xa3, 0x9f];
    webm.extend_from_slice(b"webm");
    let sniffed = sniff_with_extension(&webm, Some("MP4")).unwrap();
    assert_eq!(sniffed.kind, MediaKind::Webm);
    assert_eq!(sniffed.mismatch.unwrap().expected, "webm");

    let sniffed = sniff_with_extension(b"<svg>", Some("jpg")).unwrap();
    assert_eq!(sniffed.kind, MediaKind::Svg);
    assert_eq!(sniffed.mismatch.unwrap().expected, "svg");
}

#[test]
fn accepts_any_extension_of_a_shared_container() {
    let head = ftyp(b"isom", &[]);
    assert_eq!(
        sniff_with_extension(&head, Some("mov")).unwrap().mismatch,
        None
    );
    assert_eq!(
        sniff_with_extension(&head, Some("m4v")).unwrap().mismatch,
        None
    );
    let mut mkv = vec![0x1a, 0x45, 0xdf, 0xa3];
    mkv.extend_from_slice(b"webm");
    assert_eq!(
        sniff_with_extension(&mkv, Some("mkv")).unwrap().mismatch,
        None
    );
}

#[test]
fn a_media_extension_on_other_content_is_no_media() {
    assert!(sniff_with_extension(b"hello", Some("mp4")).is_none());
    assert!(sniff_with_extension(b"", Some("png")).is_none());
}

#[test]
fn reads_only_the_start_of_a_file() {
    let directory = tempfile::tempdir().unwrap();
    let path = directory.path().join("big.png");
    let mut bytes = PNG_MAGIC.to_vec();
    bytes.resize(HEAD_LIMIT * BIG_FILE_FACTOR, 0);
    std::fs::write(&path, bytes).unwrap();
    assert_eq!(read_head(&path).unwrap().len(), HEAD_LIMIT);
    assert_eq!(sniff_file(&path).unwrap().unwrap().kind, MediaKind::Png);
    assert!(sniff_file(&directory.path().join("none.png")).is_err());
}

#[test]
fn limits_what_a_decoder_may_produce() {
    assert!(is_within_limits(1920, 1080));
    assert!(!is_within_limits(0, 10));
    assert!(!is_within_limits(MAX_DIMENSION + 1, 1));
    assert!(!is_within_limits(MAX_DIMENSION, MAX_DIMENSION));
}
