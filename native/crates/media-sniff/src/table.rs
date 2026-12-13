//! The signature table: every constant the sniffer decides by, in one place. The host's Kotlin
//! sniffer is generated from it (`bun run gen:sniff`), so the two cannot disagree on a signature.

use crate::kind::MediaKind;

/// Formats that start with fixed bytes.
pub const PREFIXES: &[(&[u8], MediaKind)] = &[
    (
        &[0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a],
        MediaKind::Png,
    ),
    (&[0xff, 0xd8, 0xff], MediaKind::Jpeg),
    (b"GIF87a", MediaKind::Gif),
    (b"GIF89a", MediaKind::Gif),
    (b"II*\0", MediaKind::Tiff),
    (b"MM\0*", MediaKind::Tiff),
    (b"OggS", MediaKind::Ogg),
];

/// The start of an EBML (`WebM` and Matroska) file.
pub const EBML_MAGIC: &[u8] = &[0x1a, 0x45, 0xdf, 0xa3];
/// What marks an EBML file as `WebM` when it is within [`EBML_WINDOW`] bytes of the start.
pub const EBML_WEBM_DOCTYPE: &[u8] = b"webm";
/// How far into an EBML header the doc type is looked for.
pub const EBML_WINDOW: usize = 64;

/// The start of a RIFF file; its form at [`RIFF_FORM_AT`] says which format it is.
pub const RIFF_MAGIC: &[u8] = b"RIFF";
/// The RIFF forms that are media.
pub const RIFF_FORMS: &[(&[u8], MediaKind)] =
    &[(b"WEBP", MediaKind::Webp), (b"AVI ", MediaKind::Avi)];
/// Where the form of a RIFF file starts.
pub const RIFF_FORM_AT: usize = 8;
/// Where the form of a RIFF file ends.
pub const RIFF_FORM_END: usize = 12;

/// The size of the ISO box header before the brands (size, `ftyp`, major brand, minor version).
pub const FTYP_BRANDS_AT: usize = 16;
/// The length of the size that opens a box.
pub const BOX_SIZE_LEN: usize = 4;
/// The length of a brand.
pub const BRAND_LEN: usize = 4;
/// The type of the ISO box that names the brands.
pub const FTYP_TYPE: &[u8] = b"ftyp";
/// Where the major brand starts.
pub const FTYP_MAJOR_AT: usize = 8;
/// The ISO brands that name one format.
pub const BRANDS: &[(&[u8], MediaKind)] = &[
    (b"avif", MediaKind::Avif),
    (b"avis", MediaKind::Avif),
    (b"heic", MediaKind::Heic),
    (b"heix", MediaKind::Heic),
    (b"hevc", MediaKind::Heic),
    (b"hevx", MediaKind::Heic),
    (b"heim", MediaKind::Heic),
    (b"heis", MediaKind::Heic),
    (b"qt  ", MediaKind::Mov),
    (b"M4V ", MediaKind::M4v),
    (b"M4VH", MediaKind::M4v),
    (b"M4VP", MediaKind::M4v),
    (b"isom", MediaKind::Mp4),
    (b"iso2", MediaKind::Mp4),
    (b"iso4", MediaKind::Mp4),
    (b"iso5", MediaKind::Mp4),
    (b"iso6", MediaKind::Mp4),
    (b"mp41", MediaKind::Mp4),
    (b"mp42", MediaKind::Mp4),
    (b"avc1", MediaKind::Mp4),
    (b"dash", MediaKind::Mp4),
    (b"3gp4", MediaKind::Mp4),
    (b"3gp5", MediaKind::Mp4),
    (b"3gp6", MediaKind::Mp4),
    (b"3g2a", MediaKind::Mp4),
];
/// The image brands that name no codec: the compatible brands say which picture it is.
pub const IMAGE_BRANDS: &[&[u8]] = &[b"mif1", b"msf1"];
/// What an image-brand file is when no compatible brand says.
pub const IMAGE_BRAND_FALLBACK: MediaKind = MediaKind::Heic;

/// The start of an ICO file (type 1) or a CUR cursor (type 2); the byte at [`ICO_COUNT_AT`] is the
/// number of pictures, above zero.
pub const ICO_MAGICS: &[&[u8]] = &[&[0, 0, 1, 0], &[0, 0, 2, 0]];
/// Where an ICO file counts its pictures.
pub const ICO_COUNT_AT: usize = 4;

/// The start of a BMP file.
pub const BMP_MAGIC: &[u8] = b"BM";
/// The shortest BMP header.
pub const BMP_MIN_LEN: usize = 14;
/// Where the reserved zero bytes of a BMP header start.
pub const BMP_RESERVED_AT: usize = 6;
/// How many reserved bytes a BMP header has.
pub const BMP_RESERVED_LEN: usize = 4;

/// The byte order mark an SVG may start with.
pub const SVG_BOM: &[u8] = &[0xef, 0xbb, 0xbf];
/// What an SVG may hold before its first element: a prolog, a comment, a doctype (open, close).
pub const SVG_SKIPPED: &[(&[u8], &[u8])] = &[(b"<?", b"?>"), (b"<!--", b"-->"), (b"<!", b">")];
/// The first element of an SVG.
pub const SVG_ROOT: &[u8] = b"<svg";
