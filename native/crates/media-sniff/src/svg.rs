//! SVG is text: after an optional byte order mark, XML prolog, doctype, comments and white space
//! the first element is `<svg`.

use crate::table::{SVG_BOM, SVG_ROOT, SVG_SKIPPED};

pub(crate) fn is_svg(head: &[u8]) -> bool {
    let mut rest = head.strip_prefix(SVG_BOM).unwrap_or(head);
    loop {
        rest = rest.trim_ascii_start();
        let Some((_, close)) = SVG_SKIPPED.iter().find(|(open, _)| rest.starts_with(open)) else {
            return starts_with_svg(rest);
        };
        let Some(end) = find(rest, close) else {
            return false;
        };
        rest = rest.get(end + close.len()..).unwrap_or_default();
    }
}

fn starts_with_svg(rest: &[u8]) -> bool {
    let Some(after) = rest.strip_prefix(SVG_ROOT) else {
        return false;
    };
    after
        .first()
        .is_some_and(|byte| byte.is_ascii_whitespace() || matches!(byte, b'>' | b'/'))
}

fn find(haystack: &[u8], needle: &[u8]) -> Option<usize> {
    haystack
        .windows(needle.len())
        .position(|part| part == needle)
}
