//! The binary signatures: magic numbers, and the brands and doc types inside containers.
//! Every constant is in [`crate::table`].

use crate::kind::MediaKind;
use crate::table::{
    BMP_MAGIC, BMP_MIN_LEN, BMP_RESERVED_AT, BMP_RESERVED_LEN, BOX_SIZE_LEN, BRANDS, BRAND_LEN,
    EBML_MAGIC, EBML_WEBM_DOCTYPE, EBML_WINDOW, FTYP_BRANDS_AT, FTYP_MAJOR_AT, FTYP_TYPE,
    ICO_COUNT_AT, ICO_MAGICS, IMAGE_BRANDS, IMAGE_BRAND_FALLBACK, PREFIXES, RIFF_FORMS,
    RIFF_FORM_AT, RIFF_FORM_END, RIFF_MAGIC,
};

pub(crate) fn sniff_container(head: &[u8]) -> Option<MediaKind> {
    if let Some((_, kind)) = PREFIXES.iter().find(|(prefix, _)| head.starts_with(prefix)) {
        return Some(*kind);
    }
    if head.starts_with(EBML_MAGIC) {
        return Some(ebml(head));
    }
    if head.starts_with(RIFF_MAGIC) {
        return riff(head);
    }
    let has_ftyp = head.get(BOX_SIZE_LEN..BOX_SIZE_LEN + BRAND_LEN) == Some(FTYP_TYPE);
    if has_ftyp {
        return ftyp(head);
    }
    let has_ico_magic = ICO_MAGICS.iter().any(|magic| head.starts_with(magic));
    let is_ico = has_ico_magic && head.get(ICO_COUNT_AT).is_some_and(|count| *count > 0);
    if is_ico {
        return Some(MediaKind::Ico);
    }
    bmp(head)
}

fn bmp(head: &[u8]) -> Option<MediaKind> {
    let reserved = head.get(BMP_RESERVED_AT..BMP_RESERVED_AT + BMP_RESERVED_LEN)?;
    let is_bmp = head.starts_with(BMP_MAGIC)
        && head.len() >= BMP_MIN_LEN
        && reserved.iter().all(|byte| *byte == 0);
    is_bmp.then_some(MediaKind::Bmp)
}

fn riff(head: &[u8]) -> Option<MediaKind> {
    let form = head.get(RIFF_FORM_AT..RIFF_FORM_END)?;
    RIFF_FORMS
        .iter()
        .find(|(name, _)| *name == form)
        .map(|(_, kind)| *kind)
}

fn contains(window: &[u8], needle: &[u8]) -> bool {
    window.windows(needle.len()).any(|part| part == needle)
}

fn ebml(head: &[u8]) -> MediaKind {
    let window = head.get(..EBML_WINDOW).unwrap_or(head);
    if contains(window, EBML_WEBM_DOCTYPE) {
        MediaKind::Webm
    } else {
        MediaKind::Matroska
    }
}

fn brand_kind(brand: &[u8]) -> Option<MediaKind> {
    BRANDS
        .iter()
        .find(|(name, _)| *name == brand)
        .map(|(_, kind)| *kind)
}

// The major brand decides; an image brand names no codec, so the compatible brands (an `avif` or
// `heic` among them) say which picture it is.
fn ftyp(head: &[u8]) -> Option<MediaKind> {
    let major = head.get(FTYP_MAJOR_AT..FTYP_MAJOR_AT + BRAND_LEN)?;
    if let Some(kind) = brand_kind(major) {
        return Some(kind);
    }
    if !IMAGE_BRANDS.contains(&major) {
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
    found.or(Some(IMAGE_BRAND_FALLBACK))
}
