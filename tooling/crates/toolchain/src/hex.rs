//! Bytes as hexadecimal text, as a digest is written.

use std::fmt::Write as _;

/// Two lowercase digits for each byte.
pub(crate) fn hex(bytes: &[u8]) -> String {
    bytes.iter().fold(String::new(), |mut text, byte| {
        // Writing to a `String` cannot fail
        let _ = write!(text, "{byte:02x}");
        text
    })
}
