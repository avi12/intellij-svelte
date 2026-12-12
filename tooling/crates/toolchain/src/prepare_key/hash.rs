//! The two ways a set of files is hashed: by what they hold, and by what their stat says. The
//! files are read on every core and fed to the hash in their order.

use std::fs;
use std::io::ErrorKind;
use std::time::UNIX_EPOCH;

use rayon::prelude::*;
use sha2::{Digest, Sha256};

use crate::hex::hex;
use crate::prepare_key::walk::WalkedFile;

/// Between the parts of what is hashed, so two neighbours never run into one name.
const SEPARATOR: &str = "\u{241f}";
/// How many files are held in memory at once.
const READ_BATCH: usize = 256;
const MS_PER_SECOND: f64 = 1e3;
const NANOS_PER_MS: f64 = 1e6;

/// The SHA-256 of a text, in hexadecimal.
pub(super) fn text(value: &str) -> String {
    hex(&Sha256::digest(value))
}

/// The hash of the files' names and contents, without those removed since they were found, or
/// nothing when one is locked.
pub(super) fn contents(files: &[WalkedFile]) -> Option<String> {
    let mut hash = Sha256::new();
    for batch in files.chunks(READ_BATCH) {
        let read: Vec<_> = batch
            .par_iter()
            .map(|file| fs::read(&file.absolute))
            .collect();
        for (file, bytes) in batch.iter().zip(read) {
            let bytes = match bytes {
                Ok(bytes) => bytes,
                Err(error) if error.kind() == ErrorKind::NotFound => continue,
                Err(_) => return None,
            };
            hash.update(&file.relative);
            hash.update([0]);
            hash.update(bytes);
            hash.update([0]);
        }
    }

    Some(hex(&hash.finalize()))
}

/// `size:time` of a file, the time in milliseconds as Node's `mtimeMs` counts it; `missing` for a
/// file that is gone.
fn stat_signature(file: &WalkedFile) -> String {
    let stat = fs::metadata(&file.absolute).and_then(|found| Ok((found.len(), found.modified()?)));
    let Ok((size, modified)) = stat else {
        return "missing".to_owned();
    };
    let since = modified.duration_since(UNIX_EPOCH).unwrap_or_default();
    let seconds = u32::try_from(since.as_secs()).map_or(f64::from(u32::MAX), f64::from);
    let milliseconds = seconds * MS_PER_SECOND + f64::from(since.subsec_nanos()) / NANOS_PER_MS;
    // Written as JavaScript writes a number, which settles a tie between two shortest forms its way
    format!("{size}:{}", ryu_js::Buffer::new().format(milliseconds))
}

/// The hash of the files' names, sizes and times of last write.
pub(super) fn signatures(files: &[WalkedFile]) -> String {
    let found: Vec<String> = files.par_iter().map(stat_signature).collect();
    let mut hash = Sha256::new();
    for (file, signature) in files.iter().zip(found) {
        for part in [&file.relative, SEPARATOR, &signature, SEPARATOR] {
            hash.update(part);
        }
    }

    hex(&hash.finalize())
}
