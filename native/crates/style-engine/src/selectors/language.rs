//! `:lang()`: whether a language is in a range, as RFC 4647 filters it.

const SUBTAG_SEPARATOR: char = '-';
const ANY: &str = "*";
const SINGLETON_LENGTH: usize = 1;

/// Whether the language (`en-US`) is in the range (`en`, `*-US`, `de-DE`): extended filtering, where
/// a subtag of the language that the range does not name is passed over.
pub(super) fn is_in_range(language: &str, range: &str) -> bool {
    // An empty range asks for an element whose language is not known.
    let is_empty = range.is_empty() || language.is_empty();
    if is_empty {
        return range == language;
    }

    let mut subtags = language.split(SUBTAG_SEPARATOR);
    let mut wanted = range.split(SUBTAG_SEPARATOR);
    let is_same = |left: &str, right: &str| left == ANY || left.eq_ignore_ascii_case(right);
    let is_first_same = wanted
        .next()
        .zip(subtags.next())
        .is_some_and(|(left, right)| is_same(left, right));
    if !is_first_same {
        return false;
    }

    wanted.filter(|subtag| *subtag != ANY).all(|subtag| {
        subtags
            .by_ref()
            .take_while(|found| found.len() > SINGLETON_LENGTH || is_same(subtag, found))
            .any(|found| is_same(subtag, found))
    })
}

#[cfg(test)]
mod tests {
    use crate::selectors::language::is_in_range;

    #[test]
    fn filters_as_the_rfc_says() {
        for range in ["de-DE", "de-*-DE", "*-DE", "de", "DE-latn"] {
            assert!(is_in_range("de-Latn-DE", range), "{range}");
        }

        for (language, range) in [
            ("de", "de-DE"),
            ("de-x-DE", "de-DE"),
            ("en", "de"),
            ("den", "de"),
            ("en", ""),
        ] {
            assert!(!is_in_range(language, range), "{language} in {range}");
        }
    }
}
