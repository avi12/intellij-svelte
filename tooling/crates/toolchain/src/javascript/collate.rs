//! `String.prototype.localeCompare` without a locale: the root collation of the Unicode Collation
//! Algorithm at tertiary strength, as Node's ICU applies it.

use std::cmp::Ordering;
use std::sync::LazyLock;

use icu_collator::options::CollatorOptions;
use icu_collator::{Collator, CollatorBorrowed, CollatorPreferences};

/// The root collator, built once; `None` only if its compiled data failed to load.
static ROOT: LazyLock<Option<CollatorBorrowed<'static>>> = LazyLock::new(|| {
    Collator::try_new(CollatorPreferences::default(), CollatorOptions::default()).ok()
});

/// `left.localeCompare(right)`, as JavaScript orders text.
pub fn locale_compare(left: &str, right: &str) -> Ordering {
    ROOT.as_ref()
        .map_or_else(|| left.cmp(right), |collator| collator.compare(left, right))
}

#[cfg(test)]
mod tests {
    use crate::javascript::collate::locale_compare;

    #[test]
    fn punctuation_sorts_before_digits_and_lower_case_before_upper_case() {
        let mut keys = ["Ab", "aB", "ab", "a1", "a.b", "a-b", "a_b", "a b"];
        keys.sort_by(|left, right| locale_compare(left, right));
        assert_eq!(keys, ["a b", "a_b", "a-b", "a.b", "a1", "ab", "aB", "Ab"]);
    }
}
