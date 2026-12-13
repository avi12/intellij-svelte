//! SVG is text: after an optional byte order mark, XML prolog, doctype, comments and white space
//! the first element is `<svg`.

const BOM: &[u8] = &[0xef, 0xbb, 0xbf];

const SKIPPED: &[(&[u8], &[u8])] = &[(b"<?", b"?>"), (b"<!--", b"-->"), (b"<!", b">")];

pub(crate) fn is_svg(head: &[u8]) -> bool {
    let mut rest = head.strip_prefix(BOM).unwrap_or(head);
    loop {
        rest = rest.trim_ascii_start();
        let Some((_, close)) = SKIPPED.iter().find(|(open, _)| rest.starts_with(open)) else {
            return starts_with_svg(rest);
        };
        let Some(end) = find(rest, close) else {
            return false;
        };
        rest = rest.get(end + close.len()..).unwrap_or_default();
    }
}

fn starts_with_svg(rest: &[u8]) -> bool {
    let Some(after) = rest.strip_prefix(b"<svg") else {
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
