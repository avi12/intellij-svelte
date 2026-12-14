//! What a media file is, decided from its first bytes.
//!
//! The extension and the declared MIME type are never trusted: a `.png` that holds a JPEG is a
//! JPEG, and a text file named `.mp4` is no video. The extension only settles what the bytes leave
//! open (the brands of an MP4 family file) and is compared with the content so a mismatch can be
//! reported once. Only [`HEAD_LIMIT`] bytes are ever read, and nothing is executed or decoded here.

mod container;
mod kind;
mod size;
mod svg;
pub mod table;

use std::fs::File;
use std::io::{self, Read};
use std::path::Path;

pub use kind::{MediaClass, MediaKind};
pub use size::{image_size, ImageSize};

/// How many bytes of a file's start decide its kind, which is all that is ever read to sniff.
pub const HEAD_LIMIT: usize = 4096;

/// The most pixels across or down a decoder is asked to produce, so a hostile header cannot make
/// it allocate without bound.
pub const MAX_DIMENSION: u32 = 16_384;

/// The most pixels in one picture a decoder is asked to produce (64 megapixels).
pub const MAX_PIXELS: u64 = 64 * 1024 * 1024;

/// What the bytes of a file are, and whether its name agrees.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Sniffed {
    /// The format the content has.
    pub kind: MediaKind,
    /// Set when the extension names another format than the content, for the one-time report.
    pub mismatch: Option<ExtensionMismatch>,
}

/// An extension that does not fit the content.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct ExtensionMismatch {
    /// The extension the content should have, such as `webm`.
    pub expected: &'static str,
}

/// Decides the kind of `head`, the first bytes of a file; `None` when they are no supported media
/// (empty, truncated, text, or a format outside the table).
#[must_use]
pub fn sniff_bytes(head: &[u8]) -> Option<MediaKind> {
    let head = head.get(..HEAD_LIMIT).unwrap_or(head);
    container::sniff_container(head).or_else(|| svg::is_svg(head).then_some(MediaKind::Svg))
}

/// Sniffs `head` and compares the kind with `extension` (without the dot, any case).
#[must_use]
pub fn sniff_with_extension(head: &[u8], extension: Option<&str>) -> Option<Sniffed> {
    let kind = sniff_bytes(head)?;
    let mismatch = extension
        .filter(|name| !kind.accepts_extension(name))
        .map(|_| ExtensionMismatch {
            expected: kind.extension(),
        });
    Some(Sniffed { kind, mismatch })
}

/// Reads at most [`HEAD_LIMIT`] bytes from the start of `path`.
pub fn read_head(path: &Path) -> io::Result<Vec<u8>> {
    let mut head = Vec::with_capacity(HEAD_LIMIT);
    let limit = u64::try_from(HEAD_LIMIT).unwrap_or(u64::MAX);
    File::open(path)?.take(limit).read_to_end(&mut head)?;
    Ok(head)
}

/// Sniffs the file at `path` by its content, using its extension only to find a mismatch.
pub fn sniff_file(path: &Path) -> io::Result<Option<Sniffed>> {
    let head = read_head(path)?;
    let extension = path.extension().and_then(|name| name.to_str());
    Ok(sniff_with_extension(&head, extension))
}

/// Whether a picture of this size is within the limits a decoder is allowed.
#[must_use]
pub fn is_within_limits(width: u32, height: u32) -> bool {
    width > 0
        && height > 0
        && width <= MAX_DIMENSION
        && height <= MAX_DIMENSION
        && u64::from(width) * u64::from(height) <= MAX_PIXELS
}

#[cfg(test)]
mod tests;
