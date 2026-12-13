//! The hash a file's contents are remembered by, so a change is told without keeping the text.

use std::collections::hash_map::DefaultHasher;
use std::hash::Hasher;

/// The hash of `contents`, equal for equal bytes.
pub(crate) fn digest(contents: &[u8]) -> u64 {
    let mut hasher = DefaultHasher::new();
    hasher.write(contents);
    hasher.finish()
}
