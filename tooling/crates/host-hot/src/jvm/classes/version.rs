//! Gives a class a new name by rewriting the constant pools of a jar, for what no redefinition can
//! change: the new version is a class of its own, and what names the old one is redefined to name it.

use std::collections::{BTreeMap, BTreeSet};

use crate::jvm::classes::jar::{class_name, Entries};
use crate::jvm::classes::parse::rewrite_texts;

const MARK: &str = "$$v";

/// Class names as `p/C`, each with the number of the version it now has.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub(crate) struct Renames(BTreeMap<String, u32>);

pub(crate) fn versioned_name(source: &str, version: u32) -> String {
    format!("{source}{MARK}{version}")
}

/// `p/C` and 1 of `p/C$$v1`; a nested class keeps the mark in the middle of its name.
fn parsed(name: &str) -> Option<(&str, u32)> {
    let (source, rest) = name.split_once(MARK)?;
    let digits = rest.split('$').next()?;
    Some((source, digits.parse().ok()?))
}

/// The name the sources give the class `name`.
pub(crate) fn source_name(name: &str) -> &str {
    parsed(name).map_or(name, |(source, _)| source)
}

impl Renames {
    /// Moves each of `names` to its next version; a nested class moves its outermost one.
    pub(crate) fn advance(&mut self, names: &BTreeSet<String>) {
        let sources: BTreeSet<&str> = names
            .iter()
            .map(|name| {
                let source = source_name(name);
                source.split_once('$').map_or(source, |(outer, _)| outer)
            })
            .collect();
        for source in sources {
            *self.0.entry(source.to_owned()).or_default() += 1;
        }
    }

    /// Each renamed class as `p/C`, with the number of the version it now has.
    pub(crate) fn versions(&self) -> impl Iterator<Item = (&str, u32)> {
        self.0
            .iter()
            .map(|(source, version)| (source.as_str(), *version))
    }

    /// The classes renamed since `before`, with the names they now have.
    pub(crate) fn changed_since<'a>(
        &'a self,
        before: &'a Self,
    ) -> impl Iterator<Item = (&'a str, String)> {
        self.0
            .iter()
            .filter(|(source, version)| before.0.get(*source) != Some(*version))
            .map(|(source, version)| (source.as_str(), versioned_name(source, *version)))
    }

    /// The text with each source name that stands as a class name, alone or in a descriptor,
    /// replaced; nothing when none does. A name in `families` stays wherever an object is told by
    /// it, and only the classes nested in it are renamed.
    fn apply(&self, text: &str, families: &BTreeSet<String>) -> Option<String> {
        let mut renamed = text.to_owned();
        for (source, version) in &self.0 {
            let target = versioned_name(source, *version);
            let mut written = String::with_capacity(renamed.len());
            let mut rest = renamed.as_str();
            while let Some((before, after)) = rest.split_once(source.as_str()) {
                written.push_str(before);
                let is_start = written.is_empty() || written.ends_with('L');
                let is_nested = after.starts_with('$') && !after.starts_with(MARK);
                let is_end = after.is_empty() || after.starts_with([';', '<']) || is_nested;
                let is_family = families.contains(source);
                let is_renamed = !is_family || is_nested;
                let is_class_name = is_start && is_end && is_renamed;
                written.push_str(if is_class_name { &target } else { source });
                rest = after;
            }
            written.push_str(rest);
            renamed = written;
        }
        (renamed != text).then_some(renamed)
    }
}

/// The versions the classes of a jar already have.
pub(crate) fn current_renames(entries: &Entries) -> Renames {
    let mut renames = Renames::default();
    let versions = entries
        .keys()
        .filter_map(|entry| parsed(class_name(entry)?));
    for (source, version) in versions {
        let latest = renames.0.entry(source.to_owned()).or_default();
        *latest = (*latest).max(version);
    }
    renames
}

/// The jar with every renamed class, and every name of one, rewritten.
pub(crate) fn rename_all(
    entries: &Entries,
    renames: &Renames,
    families: &BTreeSet<String>,
) -> Entries {
    entries
        .iter()
        .map(|(entry, bytes)| {
            let Some(name) = class_name(entry) else {
                return (entry.clone(), bytes.clone());
            };
            let entry = renames
                .apply(name, families)
                .map_or_else(|| entry.clone(), |found| format!("{found}.class"));
            let rewritten = rewrite_texts(bytes, &|text| renames.apply(text, families));
            (entry, rewritten.unwrap_or_else(|| bytes.clone()))
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use crate::jvm::classes::version::*;

    #[test]
    fn a_class_name_is_renamed_alone_nested_and_in_descriptors() {
        let mut renames = Renames::default();
        renames.advance(&BTreeSet::from(["p/C".to_owned()]));
        assert_eq!(
            renames.apply("p/C", &BTreeSet::new()).as_deref(),
            Some("p/C$$v1")
        );
        assert_eq!(
            renames.apply("p/C$In", &BTreeSet::new()).as_deref(),
            Some("p/C$$v1$In")
        );
        assert_eq!(
            renames
                .apply("(Lp/C;I)Lp/C<TT;>;", &BTreeSet::new())
                .as_deref(),
            Some("(Lp/C$$v1;I)Lp/C$$v1<TT;>;")
        );
        assert_eq!(renames.apply("p/Cat", &BTreeSet::new()), None);
        assert_eq!(renames.apply("xp/C", &BTreeSet::new()), None);
        assert_eq!(renames.apply("p/C$$v1", &BTreeSet::new()), None);
    }

    #[test]
    fn a_jar_says_the_latest_version_of_each_class() {
        let entries: Entries = ["p/C$$v1.class", "p/C$$v2$In.class", "p/D.class"]
            .into_iter()
            .map(|entry| (entry.to_owned(), Vec::new()))
            .collect();
        let mut wanted = Renames::default();
        for _ in 0..2 {
            wanted.advance(&BTreeSet::from(["p/C".to_owned()]));
        }
        assert_eq!(current_renames(&entries), wanted);
    }
}
