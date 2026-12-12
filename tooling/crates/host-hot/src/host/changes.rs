//! Whether a batch of edits can change the generated host project. Preparing it bundles the whole
//! app, so it runs only when what it is generated from differs: `hot-core`'s fingerprint reads that
//! from the sources' syntax trees (`tooling/PROTOCOL.md`). Anything that is no source, such as an
//! icon or a catalog, always can, and so can an entrypoint that appears or disappears.

use std::ffi::OsString;
use std::path::Path;

use hot_core::FingerprintCache;

use crate::report::Sources;
use crate::watch::content::Change;

const SOURCE_EXTENSIONS: [&str; 8] = ["ts", "js", "mts", "mjs", "cts", "cjs", "svelte", "css"];

/// The fingerprint of what the host project is generated from, or nothing while a source does not
/// parse.
pub(crate) fn fingerprint(cache: &mut FingerprintCache, sources: &Sources) -> Option<u64> {
    let mut arguments: Vec<OsString> = vec![
        "--root".into(),
        sources.root.clone().into(),
        "--entry".into(),
        sources.config_file.clone().into(),
    ];
    for (find, target) in &sources.alias {
        arguments.push("--alias".into());
        arguments.push(format!("{find}={target}").into());
    }
    let entrypoints = sources.entrypoints.iter().filter(|file| file.is_file());
    for input in std::iter::once(&sources.config_file).chain(entrypoints) {
        arguments.push("--input".into());
        arguments.push(input.into());
    }
    hot_core::fingerprint_cached(cache, svelte_hot::profile(), arguments)
        .map_err(|error| eprintln!("{error}"))
        .ok()
}

/// Collects the files edited since the last look.
#[derive(Debug, Default)]
pub(crate) struct Edits {
    last: Option<u64>,
    is_forced: bool,
    /// Whether a file appeared, went or is no source since imports were last followed.
    is_layout_changed: bool,
}

impl Edits {
    pub(crate) fn new(last: Option<u64>) -> Self {
        Self {
            last,
            is_forced: false,
            is_layout_changed: false,
        }
    }

    pub(crate) fn note(&mut self, file: &Path, change: Change, entrypoints_directory: &Path) {
        let is_source = file
            .extension()
            .and_then(|found| found.to_str())
            .is_some_and(|found| SOURCE_EXTENSIONS.contains(&found));
        let is_entrypoint_moved =
            change == Change::Structural && file.starts_with(entrypoints_directory);
        self.is_forced |= !is_source || is_entrypoint_moved;
        // A `package.json` or a moved file can change where an import leads; an edited source cannot
        self.is_layout_changed |= !is_source || change == Change::Structural;
    }

    /// Whether an import may lead elsewhere than it did, once; asked at each fingerprint.
    pub(crate) fn take_layout_change(&mut self) -> bool {
        std::mem::take(&mut self.is_layout_changed)
    }

    /// The host project was not generated: the next edit tries again, whatever it changes, as the
    /// fix may leave every exported value as it was.
    pub(crate) fn retry(&mut self) {
        self.is_forced = true;
    }

    /// Whether the host project can differ now, which starts the next batch. A source that does
    /// not parse leaves the previous host standing until it does.
    pub(crate) fn take(&mut self, next: Option<u64>) -> bool {
        let is_changed = next.is_some() && next != self.last;
        let is_needed = self.is_forced || is_changed;
        self.is_forced = false;
        self.last = next.or(self.last);
        is_needed
    }
}

#[cfg(test)]
mod tests {
    use std::path::Path;

    use crate::host::changes::*;

    fn note(edits: &mut Edits, file: &str, change: Change) {
        edits.note(Path::new(file), change, Path::new("p/entrypoints"));
    }

    #[test]
    fn a_source_edit_counts_only_when_the_fingerprint_differs() {
        let mut edits = Edits::new(Some(1));
        note(&mut edits, "p/row.ts", Change::Edited);
        assert!(!edits.take(Some(1)));
        assert!(edits.take(Some(2)));
    }

    #[test]
    fn a_file_that_is_no_source_or_a_new_entrypoint_always_counts_once() {
        let mut edits = Edits::new(Some(1));
        note(&mut edits, "p/icons/run.svg", Change::Edited);
        assert!(edits.take(Some(1)));
        assert!(!edits.take(Some(1)));
        note(
            &mut edits,
            "p/entrypoints/new.action.ts",
            Change::Structural,
        );
        assert!(edits.take(Some(1)));
    }

    #[test]
    fn only_a_file_that_moves_or_is_no_source_changes_where_imports_lead() {
        let mut edits = Edits::new(Some(1));
        note(&mut edits, "p/row.ts", Change::Edited);
        assert!(!edits.take_layout_change());
        note(&mut edits, "p/row.ts", Change::Structural);
        assert!(edits.take_layout_change());
        assert!(!edits.take_layout_change());
        note(&mut edits, "p/package.json", Change::Edited);
        assert!(edits.take_layout_change());
    }

    #[test]
    fn a_failed_generation_is_tried_again_at_the_next_edit() {
        let mut edits = Edits::new(Some(1));
        assert!(edits.take(Some(2)));
        edits.retry();
        note(&mut edits, "p/row.ts", Change::Edited);
        assert!(edits.take(Some(2)));
    }

    #[test]
    fn a_source_that_does_not_parse_keeps_the_last_fingerprint() {
        let mut edits = Edits::new(Some(1));
        assert!(!edits.take(None));
        assert!(!edits.take(Some(1)));
    }
}
