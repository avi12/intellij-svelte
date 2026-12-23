//! What a value depends on besides the declaration it is in, found without an element.

use crate::cascade::substitution::{first_call, with_fallback};

/// Whether a value is read only once an element is known, so it cannot be judged before.
pub(crate) fn has_substitution(value: &str) -> bool {
    first_call(value).is_some()
}

/// What of an element, and of those around it, the values of a stylesheet read.
#[derive(Debug, Default)]
pub(crate) struct Reads {
    /// The attributes `attr()` names.
    pub(crate) attributes: Vec<String>,
    /// `sibling-index()` or `sibling-count()`.
    pub(crate) is_counting_siblings: bool,
}

impl Reads {
    pub(crate) fn add(&mut self, value: &str) {
        let mut rest = value;
        while let Some(call) = first_call(rest) {
            let name = call.name.to_ascii_lowercase();
            self.is_counting_siblings |= name.starts_with("sibling-");
            let is_attribute = name == "attr";
            if is_attribute {
                let (attribute, _) = with_fallback(call.inside);
                let word = attribute.split_whitespace().next().unwrap_or_default();
                let own = word.rsplit('|').next().unwrap_or(word);
                self.attributes.push(own.to_owned());
            }

            self.add(call.inside);
            rest = rest.get(call.end..).unwrap_or_default();
        }
    }
}
