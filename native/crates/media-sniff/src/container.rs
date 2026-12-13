//! The binary signatures: magic numbers, and the brands and doc types inside containers.

use crate::kind::MediaKind;

const PNG: &[u8] = &[0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a];
const EBML: &[u8] = &[0x1a, 0x45, 0xdf, 0xa3];
/// How far into an EBML header the doc type is looked for.
const EBML_WINDOW: usize = 64;
/// The size of the ISO box header before the brands (size, `ftyp`, major brand, minor version).
const FTYP_BRANDS_AT: usize = 16;
const BOX_SIZE_LEN: usize = 4;
const BRAND_LEN: usize = 4;
const BMP_RESERVED_AT: usize = 6;
const BMP_MIN_LEN: usize = 14;
const ICO_COUNT_AT: usize = 4;
const ICO_MAGIC: &[u8] = &[0, 0, 1, 0];
const BMP_RESERVED_LEN: usize = 4;
const RIFF_FORM_AT: usize = 8;
const RIFF_FORM_END: usize = 12;
const FTYP_MAJOR_AT: usize = 8;

/// Signatures of the formats that start with fixed bytes.
const PREFIXES: &[(&[u8], MediaKind)] = &[
    (PNG, MediaKind::Png),
    (&[0xff, 0xd8, 0xff], MediaKind::Jpeg),
    (b"GIF87a", MediaKind::Gif),
    (b"GIF89a", MediaKind::Gif),
    (b"II*\0", MediaKind::Tiff),
    (b"MM\0*", MediaKind::Tiff),
    (b"OggS", MediaKind::Ogg),
];

pub(crate) fn sniff_container(head: &[u8]) -> Option<MediaKind> {
    if let Some((_, kind)) = PREFIXES.iter().find(|(prefix, _)| head.starts_with(prefix)) {
        return Some(*kind);
    }
    if head.starts_with(EBML) {
        return Some(ebml(head));
    }
    if head.starts_with(b"RIFF") {
        return riff(head);
    }
    let has_ftyp = head.get(BOX_SIZE_LEN..BOX_SIZE_LEN + BRAND_LEN) == Some(b"ftyp");
    if has_ftyp {
        return ftyp(head);
    }
    let is_ico =
        head.starts_with(ICO_MAGIC) && head.get(ICO_COUNT_AT).is_some_and(|count| *count > 0);
    if is_ico {
        return Some(MediaKind::Ico);
    }
    bmp(head)
}

fn bmp(head: &[u8]) -> Option<MediaKind> {
    let reserved = head.get(BMP_RESERVED_AT..BMP_RESERVED_AT + BMP_RESERVED_LEN)?;
    let is_bmp =
        head.starts_with(b"BM") && head.len() >= BMP_MIN_LEN && reserved == [0; BMP_RESERVED_LEN];
    is_bmp.then_some(MediaKind::Bmp)
}

fn riff(head: &[u8]) -> Option<MediaKind> {
    match head.get(RIFF_FORM_AT..RIFF_FORM_END)? {
        b"WEBP" => Some(MediaKind::Webp),
        b"AVI " => Some(MediaKind::Avi),
        _ => None,
    }
}

fn contains(window: &[u8], needle: &[u8]) -> bool {
    window.windows(needle.len()).any(|part| part == needle)
}

fn ebml(head: &[u8]) -> MediaKind {
    let window = head.get(..EBML_WINDOW).unwrap_or(head);
    if contains(window, b"webm") {
        MediaKind::Webm
    } else {
        MediaKind::Matroska
    }
}

fn brand_kind(brand: &[u8]) -> Option<MediaKind> {
    match brand {
        b"avif" | b"avis" => Some(MediaKind::Avif),
        b"heic" | b"heix" | b"hevc" | b"hevx" | b"heim" | b"heis" => Some(MediaKind::Heic),
        b"qt  " => Some(MediaKind::Mov),
        b"M4V " | b"M4VH" | b"M4VP" => Some(MediaKind::M4v),
        b"isom" | b"iso2" | b"iso4" | b"iso5" | b"iso6" | b"mp41" | b"mp42" | b"avc1" | b"dash"
        | b"3gp4" | b"3gp5" | b"3gp6" | b"3g2a" => Some(MediaKind::Mp4),
        _ => None,
    }
}

// The major brand decides; `mif1` and `msf1` are image brands that name no codec, so the
// compatible brands (an `avif` or `heic` among them) say which picture it is.
fn ftyp(head: &[u8]) -> Option<MediaKind> {
    let major = head.get(FTYP_MAJOR_AT..FTYP_MAJOR_AT + BRAND_LEN)?;
    if let Some(kind) = brand_kind(major) {
        return Some(kind);
    }
    let is_image_brand = major == b"mif1" || major == b"msf1";
    if !is_image_brand {
        return None;
    }
    let size = head.get(..BOX_SIZE_LEN)?;
    let declared = usize::try_from(u32::from_be_bytes(size.try_into().ok()?)).ok()?;
    let end = declared.min(head.len());
    let compatible = head.get(FTYP_BRANDS_AT..end)?;
    let found = compatible
        .as_chunks::<BRAND_LEN>()
        .0
        .iter()
        .filter_map(|brand| brand_kind(brand))
        .find(|kind| matches!(kind, MediaKind::Avif | MediaKind::Heic));
    found.or(Some(MediaKind::Heic))
}
