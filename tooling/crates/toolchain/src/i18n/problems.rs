//! Where the catalogs disagree with the default locale's, and which messages nothing names.

use rayon::prelude::*;

use crate::i18n::catalog::{Catalog, CatalogEntry, Catalogs};

/// The digits of the `$0` to `$9` slots an entry's texts use, as a bit set.
fn slots_of(entry: &CatalogEntry) -> u16 {
    entry
        .texts()
        .flat_map(|text| text.as_bytes().windows(2))
        .filter_map(|pair| match pair {
            [b'$', digit] if digit.is_ascii_digit() => Some(1_u16 << (digit - b'0')),
            _ => None,
        })
        .fold(0, |slots, slot| slots | slot)
}

/// One locale's problems against the default catalog.
fn problems_of(
    locale: &str,
    catalog: &Catalog,
    base: &Catalog,
    default_locale: &str,
) -> Vec<String> {
    let missing = base
        .keys()
        .filter(|name| !catalog.contains_key(*name))
        .map(|name| format!("{locale}: missing \"{name}\", which {default_locale} has"));
    let extra = catalog
        .keys()
        .filter(|name| !base.contains_key(*name))
        .map(|name| format!("{locale}: \"{name}\" is not in {default_locale}, the default locale"));
    let reslotted = catalog
        .iter()
        .filter(|(name, entry)| {
            base.get(*name)
                .is_some_and(|base_entry| slots_of(entry) & !slots_of(base_entry) != 0)
        })
        .map(|(name, _entry)| {
            format!("{locale}: \"{name}\" uses $n slots that {default_locale} does not")
        });
    missing.chain(extra).chain(reslotted).collect()
}

/// Every way the other catalogs disagree with the default locale's: a message missing, one the
/// default lacks, or one that uses slots the default does not.
pub fn catalog_problems(catalogs: &Catalogs, default_locale: &str) -> Vec<String> {
    let empty = Catalog::default();
    let base = catalogs.get(default_locale).unwrap_or(&empty);
    catalogs
        .par_iter()
        .filter(|(locale, _catalog)| *locale != default_locale)
        .flat_map_iter(|(locale, catalog)| problems_of(locale, catalog, base, default_locale))
        .collect()
}

/// The messages of a catalog no source names as `"name"`, `'name'` or `__MSG_name__`.
pub fn unused_messages(catalog: &Catalog, sources: &[String]) -> Vec<String> {
    catalog
        .par_keys()
        .filter(|name| {
            let quoted = [
                format!("\"{name}\""),
                format!("'{name}'"),
                format!("__MSG_{name}__"),
            ];
            let is_named = sources
                .iter()
                .any(|source| quoted.iter().any(|needle| source.contains(needle.as_str())));
            !is_named
        })
        .cloned()
        .collect()
}

#[cfg(test)]
mod tests {
    use crate::i18n::catalog::{Catalog, Catalogs};
    use crate::i18n::problems::{catalog_problems, unused_messages};

    #[test]
    fn agreeing_catalogs_have_no_problems_and_unnamed_messages_are_unused() {
        let catalogs: Catalogs = serde_json::from_str(
            r#"{"en":{"run":{"message":"$1"},"x":{"message":"x"}},"he":{"run":{"message":"$1"},"x":{"message":"x"}}}"#,
        )
        .unwrap();
        assert_eq!(catalog_problems(&catalogs, "en"), Vec::<String>::new());
        let english: &Catalog = &catalogs["en"];
        assert_eq!(unused_messages(english, &["\"run\"".to_owned()]), ["x"]);
    }
}
