//! Locale names in the folder spelling (`pt_BR`), the chain a message is looked up along, and the
//! direction of a locale's script.

use serde::Serialize;

/// The writing direction of a locale.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum BidiDirection {
    /// Left to right.
    Ltr,
    /// Right to left.
    Rtl,
}

/// The languages written right to left.
const RTL_LANGUAGES: [&str; 11] = [
    "ar", "he", "iw", "fa", "ur", "yi", "ps", "sd", "ug", "dv", "ckb",
];

/// The language and the region of a locale in any spelling (`pt-br`, `pt_BR`).
fn parts(locale: &str) -> (&str, Option<&str>) {
    let mut pieces = locale.split(['-', '_']);
    let language = pieces.next().unwrap_or_default();
    (language, pieces.next())
}

/// A locale in the folder spelling: `pt-br` is `pt_BR`; anything after the region is dropped.
pub fn normalize_locale(locale: &str) -> String {
    let (language, region) = parts(locale);
    match region.filter(|region| !region.is_empty()) {
        Some(region) => format!("{}_{}", language.to_lowercase(), region.to_uppercase()),
        None => language.to_lowercase(),
    }
}

/// The most locales a chain holds: the full one, its language and the default.
const CHAIN_LENGTH: usize = 3;

/// Where a message is looked for: the full locale, its language, then the default locale.
pub fn locale_chain(locale: &str, default_locale: &str) -> Vec<String> {
    let full = normalize_locale(locale);
    let language = full.split('_').next().unwrap_or_default().to_owned();
    let mut chain: Vec<String> = Vec::with_capacity(CHAIN_LENGTH);
    for item in [full.clone(), language, normalize_locale(default_locale)] {
        let is_new = !item.is_empty() && !chain.contains(&item);
        if is_new {
            chain.push(item);
        }
    }
    chain
}

/// The writing direction of a locale's language.
pub fn bidi_of(locale: &str) -> BidiDirection {
    let normalized = normalize_locale(locale);
    let language = normalized.split('_').next().unwrap_or_default();
    if RTL_LANGUAGES.contains(&language) {
        BidiDirection::Rtl
    } else {
        BidiDirection::Ltr
    }
}

#[cfg(test)]
mod tests {
    use crate::i18n::locale::{bidi_of, locale_chain, normalize_locale, BidiDirection};

    #[test]
    fn a_locale_falls_back_to_its_language_then_the_default() {
        assert_eq!(normalize_locale("pt-br"), "pt_BR");
        assert_eq!(locale_chain("he-IL", "en"), ["he_IL", "he", "en"]);
        assert_eq!(bidi_of("he_IL"), BidiDirection::Rtl);
        assert_eq!(bidi_of("en_US"), BidiDirection::Ltr);
    }
}
