//! File watching: which changes count, delivered in debounced batches.

use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::mpsc::{self, Sender};
use std::sync::{Arc, Mutex, PoisonError};
use std::thread;
use std::time::Duration;

use notify::event::{EventKind, ModifyKind};
use notify::{RecommendedWatcher, RecursiveMode, Watcher};
use tool_folders::TOOL_FOLDERS;

use crate::error::Result;
use crate::protocol::RequestId;

mod batch;

use batch::{next_delivery, Change, Signal};
pub(crate) use batch::{Batch, Delivery};

/// How long the files must be quiet before a batch is delivered.
const QUIET: Duration = Duration::from_millis(1);
/// A rebuild of the framework rewrites many files in a row, with pauses between them.
const FRAMEWORK_QUIET: Duration = Duration::from_millis(500);
/// The files of a dependency whose edit in place counts: a change of one reloads what imports it.
const DEPENDENCY_SOURCES: [&str; 12] = [
    "js", "mjs", "cjs", "json", "ts", "mts", "cts", "tsx", "svelte", "css", "scss", "sass",
];
/// The folders of `node_modules` that only tools write into.
const DEPENDENCY_TOOL_FOLDERS: [&str; 3] = [".bin", ".cache", ".vite"];
/// Prefixes of the JSON files that change how imports resolve.
const CONFIG_FILES: [&str; 2] = ["package", "tsconfig"];
/// What an install writes last, besides `package-lock.json`, which `CONFIG_FILES` covers.
const LOCKFILES: [&str; 4] = ["bun.lock", "bun.lockb", "pnpm-lock.yaml", "yarn.lock"];
/// The prefix of the files `import.meta.env` is read from.
const ENV_FILE: &str = ".env";

/// The folders to watch.
pub(crate) struct Watched<'a> {
    pub(crate) root: &'a Path,
    /// The built framework: it is watched from its parent, as a build may replace the folder.
    pub(crate) framework: Option<&'a Path>,
    /// Folders outside the root that are watched as the root is.
    pub(crate) others: &'a [PathBuf],
    /// More directory names to ignore under the root.
    pub(crate) ignored: &'a [String],
    /// A folder whose own scripts count even inside an ignored one: the generated entry's.
    pub(crate) generated: Option<&'a Path>,
}

/// The watch under way: it lasts until this is dropped.
pub(crate) struct Watching {
    _watchers: Vec<RecommendedWatcher>,
    marks: Sender<Signal>,
    /// The folders watched with all they hold, but for what is ignored in them.
    folders: Vec<PathBuf>,
    ignored: Vec<String>,
    /// What is watched outside them: the files a compiled module was made from.
    outside: Outside,
}

/// How many folders outside the watched ones get a watch of their own. A watch costs a 64 KB
/// buffer and two handles on Windows, so past this the watches of sibling folders merge into one of
/// their nearest common parent.
const OUTSIDE_WATCH_LIMIT: usize = 8;

/// The files outside the watched folders whose edits count, by their folder. One watcher serves
/// them all, as each watcher has a thread of its own and a dependency's folder holds many files.
#[derive(Default)]
struct Outside {
    watcher: Option<RecommendedWatcher>,
    files: Arc<Mutex<HashMap<PathBuf, HashSet<PathBuf>>>>,
    /// The folders the watcher watches, each with whether the folders under it are watched too.
    roots: HashMap<PathBuf, RecursiveMode>,
}

impl Outside {
    /// The folders watched, each with the files of it that count.
    #[cfg(test)]
    fn folders(&self) -> usize {
        self.files
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .len()
    }

    /// The watchers (and so the threads) that serve them: one, or none before the first file.
    #[cfg(test)]
    fn watchers(&self) -> usize {
        usize::from(self.watcher.is_some())
    }

    /// The watches the watcher holds, which is what costs memory and handles.
    #[cfg(test)]
    fn watches(&self) -> usize {
        self.roots.len()
    }

    /// Whether a watch reports what happens in the folder.
    fn is_covered(&self, folder: &Path) -> bool {
        self.roots.iter().any(|(root, mode)| {
            folder == root || (*mode == RecursiveMode::Recursive && folder.starts_with(root))
        })
    }

    /// Notes a file that counts, and whether it was not noted before.
    fn note(&self, file: &Path, parent: &Path) -> bool {
        let mut files = self.files.lock().unwrap_or_else(PoisonError::into_inner);
        if let Some(known) = files.get_mut(parent) {
            return !known.contains(file) && known.insert(file.to_path_buf());
        }
        files
            .entry(parent.to_path_buf())
            .or_default()
            .insert(file.to_path_buf())
    }

    fn add(&mut self, file: &Path, parent: &Path, marks: &Sender<Signal>) -> Result<()> {
        if !self.note(file, parent) {
            return Ok(());
        }
        if self.is_covered(parent) {
            return Ok(());
        }
        let watcher = match &mut self.watcher {
            Some(watcher) => watcher,
            none => {
                let files = Arc::clone(&self.files);
                let created = notify::recommended_watcher(handler(
                    marks.clone(),
                    QUIET,
                    DependencyEdits::Ignored,
                    move |path: &Path| {
                        let files = files.lock().unwrap_or_else(PoisonError::into_inner);
                        path.parent()
                            .and_then(|parent| files.get(parent))
                            .is_some_and(|wanted| wanted.contains(path))
                    },
                ))?;
                none.insert(created)
            }
        };
        watcher.watch(parent, RecursiveMode::NonRecursive)?;
        self.roots
            .insert(parent.to_path_buf(), RecursiveMode::NonRecursive);
        self.merge();
        Ok(())
    }

    /// While more folders are watched than the limit, watches the deepest folder that holds
    /// several of them, with what is under it, in place of them.
    fn merge(&mut self) {
        loop {
            let is_over_limit = self.roots.len() > OUTSIDE_WATCH_LIMIT;
            if !is_over_limit {
                return;
            }
            let Some(parent) = self.deepest_shared_parent() else {
                return;
            };
            let Some(watcher) = &mut self.watcher else {
                return;
            };
            let was_watched = self.roots.contains_key(&parent);
            if was_watched {
                // A folder is watched in one way at a time
                let _ = watcher.unwatch(&parent);
            }
            if let Err(error) = watcher.watch(&parent, RecursiveMode::Recursive) {
                eprintln!("hot-core: cannot watch {}: {error}", parent.display());
                return;
            }
            let inside: Vec<PathBuf> = self
                .roots
                .keys()
                .filter(|root| root.starts_with(&parent) && **root != parent)
                .cloned()
                .collect();
            for root in inside {
                // Its watch is the parent's now
                let _ = watcher.unwatch(&root);
                self.roots.remove(&root);
            }
            self.roots.insert(parent, RecursiveMode::Recursive);
        }
    }

    /// The deepest folder that is the parent, at any depth, of at least two watched ones, never a
    /// drive's root.
    fn deepest_shared_parent(&self) -> Option<PathBuf> {
        let mut shared: HashMap<&Path, usize> = HashMap::new();
        for root in self.roots.keys() {
            let parents = root.ancestors().skip(1);
            for parent in parents.take_while(|parent| parent.parent().is_some()) {
                *shared.entry(parent).or_default() += 1;
            }
        }
        shared
            .into_iter()
            .filter(|(_, count)| *count >= 2)
            .max_by_key(|(parent, count)| (parent.components().count(), *count))
            .map(|(parent, _)| parent.to_path_buf())
    }

    /// Ends the watch of every folder that is gone.
    fn drop_vanished(&mut self) {
        let gone: Vec<PathBuf> = self
            .roots
            .keys()
            .filter(|dir| !dir.is_dir())
            .cloned()
            .collect();
        {
            let mut files = self.files.lock().unwrap_or_else(PoisonError::into_inner);
            for folder in &gone {
                files.retain(|dir, _| !dir.starts_with(folder));
            }
        }
        // Unwatching waits for the watcher's thread, which may wait for the lock
        let Some(watcher) = &mut self.watcher else {
            return;
        };
        for folder in gone {
            // A folder that is gone has nothing left to unwatch
            let _ = watcher.unwatch(&folder);
            self.roots.remove(&folder);
        }
    }
}

impl Watching {
    /// Watches a file whose edits no watched folder reports, such as an input a compiler named
    /// outside the project, or a stylesheet of a dependency.
    pub(crate) fn cover(&mut self, file: &Path) {
        let is_reported = self.folders.iter().any(|folder| {
            let is_dropped = is_ignored(folder, file, &self.ignored);
            file.starts_with(folder) && (!is_dropped || is_edited_dependency(file))
        });
        if is_reported {
            return;
        }
        let Some(parent) = file.parent() else {
            return;
        };
        match self.outside.add(file, parent, &self.marks) {
            Ok(()) => {}
            // A moved or deleted file has nothing left to watch
            Err(_) if !parent.is_dir() => {}
            Err(error) => eprintln!("hot-core: cannot watch {}: {error}", file.display()),
        }
    }

    /// Ends the watch of every folder that is gone, so that one made again under its name is
    /// watched anew.
    pub(crate) fn drop_vanished(&mut self) {
        self.outside.drop_vanished();
    }

    /// Has `mark` delivered once the changes seen so far have been.
    pub(crate) fn mark(&self, mark: RequestId) {
        // The thread ends only with the server
        let _ = self.marks.send(Signal::Mark(mark));
    }
}

/// Watches until what is returned is dropped. `deliver` runs on the debounce thread;
/// returning `false` ends it.
pub(crate) fn watch(
    watched: &Watched<'_>,
    deliver: impl Fn(Delivery) -> bool + Send + 'static,
) -> Result<Watching> {
    let (sender, changes) = mpsc::channel();
    let marks = sender.clone();
    let ignored: Vec<String> = TOOL_FOLDERS
        .iter()
        .map(ToString::to_string)
        .chain(watched.ignored.iter().cloned())
        .collect();
    let mut watchers = Vec::new();
    for folder in std::iter::once(watched.root).chain(watched.others.iter().map(PathBuf::as_path)) {
        let base = folder.to_path_buf();
        let ignored = ignored.clone();
        let generated = watched.generated.map(Path::to_path_buf);
        watchers.push(observe(
            (folder, RecursiveMode::Recursive),
            sender.clone(),
            QUIET,
            DependencyEdits::Counted,
            move |path| {
                !is_ignored(&base, path, &ignored) || is_generated(generated.as_deref(), path)
            },
        )?);
    }
    let framework = watched
        .framework
        .and_then(|built| Some((built, built.parent()?)));
    if let Some((built, parent)) = framework {
        let built: PathBuf = built.to_path_buf();
        watchers.push(observe(
            (parent, RecursiveMode::Recursive),
            sender,
            FRAMEWORK_QUIET,
            DependencyEdits::Ignored,
            move |path| path.starts_with(&built),
        )?);
    }
    thread::spawn(move || {
        while let Some(delivery) = next_delivery(&changes) {
            if !deliver(delivery) {
                return;
            }
        }
    });
    let mut watching = Watching {
        _watchers: watchers,
        marks,
        folders: std::iter::once(watched.root)
            .chain(watched.others.iter().map(PathBuf::as_path))
            .map(Path::to_path_buf)
            .collect(),
        ignored,
        outside: Outside::default(),
    };
    cover_lockfiles(&mut watching, watched.root);
    Ok(watching)
}

/// Whether a file of a dependency, edited in place, counts as a change.
#[derive(Clone, Copy)]
enum DependencyEdits {
    Counted,
    Ignored,
}

fn observe(
    (folder, mode): (&Path, RecursiveMode),
    sender: Sender<Signal>,
    quiet: Duration,
    dependency_edits: DependencyEdits,
    is_wanted: impl Fn(&Path) -> bool + Send + 'static,
) -> Result<RecommendedWatcher> {
    let mut watcher =
        notify::recommended_watcher(handler(sender, quiet, dependency_edits, is_wanted))?;
    watcher.watch(folder, mode)?;
    Ok(watcher)
}

/// What a watcher does with an event: the wanted paths go to the debounce thread.
fn handler(
    sender: Sender<Signal>,
    quiet: Duration,
    dependency_edits: DependencyEdits,
    is_wanted: impl Fn(&Path) -> bool + Send + 'static,
) -> impl FnMut(notify::Result<notify::Event>) + Send + 'static {
    move |event| {
        let event = match event {
            Ok(event) => event,
            Err(error) => {
                eprintln!("hot-core: watcher: {error}");
                return;
            }
        };
        let Some(is_structural) = classify(event.kind) else {
            return;
        };
        let is_dependency_edit =
            matches!(dependency_edits, DependencyEdits::Counted) && !is_structural;
        let is_counted =
            |path: &Path| is_wanted(path) || (is_dependency_edit && is_edited_dependency(path));
        for path in event.paths.into_iter().filter(|path| is_counted(path)) {
            let is_structural = is_structural || is_config(&path);
            // The receiver is gone only while the server shuts down
            let _ = sender.send(Signal::Change(Change {
                path,
                is_structural,
                quiet,
            }));
        }
    }
}

/// Whether the path is a source file of a dependency, which an install or a tool does not write.
fn is_edited_dependency(path: &Path) -> bool {
    let mut parts = path.components().map(std::path::Component::as_os_str);
    let Some(inside) = parts
        .by_ref()
        .skip_while(|part| *part != "node_modules")
        .nth(1)
    else {
        return false;
    };
    let is_tool_folder = DEPENDENCY_TOOL_FOLDERS.iter().any(|name| inside == *name);
    let is_source = path
        .extension()
        .and_then(|found| found.to_str())
        .is_some_and(|found| DEPENDENCY_SOURCES.contains(&found));
    is_source && !is_tool_folder
}

/// Whether the event is structural, or `None` when it is no change at all.
fn classify(kind: EventKind) -> Option<bool> {
    match kind {
        EventKind::Create(_) | EventKind::Remove(_) | EventKind::Modify(ModifyKind::Name(_)) => {
            Some(true)
        }
        EventKind::Modify(_) => Some(false),
        _ => None,
    }
}

fn is_ignored(root: &Path, path: &Path, ignored: &[String]) -> bool {
    path.strip_prefix(root).is_ok_and(|relative| {
        relative
            .components()
            .any(|part| ignored.iter().any(|name| part.as_os_str() == name.as_str()))
    })
}

fn is_generated(folder: Option<&Path>, path: &Path) -> bool {
    path.parent() == folder && path.extension().is_some_and(|found| found == "js")
}

/// A workspace keeps its lockfile above its members, where nothing else is watched: without it, a
/// dependency a member gains would not resolve until another file changed the layout.
fn cover_lockfiles(watching: &mut Watching, root: &Path) {
    let above = root.ancestors().skip(1);
    let lockfiles = above.flat_map(|folder| LOCKFILES.map(|name| folder.join(name)));
    for lockfile in lockfiles.filter(|file| file.is_file()) {
        watching.cover(&lockfile);
    }
}

/// Whether a change of the file's content alone changes what other modules become.
fn is_config(path: &Path) -> bool {
    let Some(name) = path.file_name().and_then(|name| name.to_str()) else {
        return false;
    };
    let is_json = path.extension().is_some_and(|found| found == "json");
    let is_resolution = is_json && CONFIG_FILES.iter().any(|prefix| name.starts_with(prefix));
    is_resolution || LOCKFILES.contains(&name) || name.starts_with(ENV_FILE)
}

#[cfg(test)]
mod tests {
    use std::collections::BTreeSet;
    use std::path::Path;

    use crate::files::watch::*;

    /// How long a test waits for the watcher to deliver a batch.
    const DELIVERY_WAIT: Duration = Duration::from_secs(10);
    /// How many writes of a rebuild fit in the quiet period.
    const PAUSES_PER_QUIET: u32 = 3;

    #[test]
    fn dependencies_are_ignored_but_not_the_root_location() {
        let root = Path::new("/x/node_modules/project");
        let ignored = ["node_modules".to_owned()];
        assert!(!is_ignored(root, &root.join("src/a.ts"), &ignored));
        let dependency = root.join("node_modules/a/index.js");
        assert!(is_ignored(root, &dependency, &ignored));
    }

    #[test]
    fn an_edited_dependency_source_counts_but_a_tool_folder_does_not() {
        assert!(is_edited_dependency(Path::new(
            "/p/node_modules/a/index.js"
        )));
        assert!(is_edited_dependency(Path::new(
            "/p/node_modules/@s/a/x.svelte"
        )));
        assert!(!is_edited_dependency(Path::new(
            "/p/node_modules/.vite/deps/a.js"
        )));
        assert!(!is_edited_dependency(Path::new(
            "/p/node_modules/a/readme.md"
        )));
        assert!(!is_edited_dependency(Path::new("/p/src/a.js")));
    }

    #[test]
    fn a_generated_script_counts_but_not_what_is_beside_or_under_it() {
        let folder = Some(Path::new("/p/.out/app"));
        assert!(is_generated(folder, Path::new("/p/.out/app/entry.js")));
        assert!(!is_generated(folder, Path::new("/p/.out/app/a.json")));
        assert!(!is_generated(folder, Path::new("/p/.out/app/x/b.js")));
        assert!(!is_generated(None, Path::new("/p/.out/app/entry.js")));
    }

    #[test]
    fn settings_files_are_structural() {
        for name in [
            "package.json",
            "tsconfig.app.json",
            "bun.lock",
            ".env",
            ".env.local",
        ] {
            assert!(is_config(Path::new(name)), "{name}");
        }
        assert!(!is_config(Path::new("data.json")));
    }

    #[test]
    fn files_of_one_folder_share_a_watch_which_goes_with_the_folder() {
        let project = tempfile::tempdir().unwrap();
        let outside = tempfile::tempdir().unwrap();
        let folder = outside.path().join("package");
        std::fs::create_dir(&folder).unwrap();
        let watched = Watched {
            root: project.path(),
            framework: None,
            others: &[],
            ignored: &[],
            generated: None,
        };
        let mut watching = watch(&watched, |_| true).unwrap();
        let before = watching.outside.folders();
        watching.cover(&folder.join("a.js"));
        watching.cover(&folder.join("b.js"));
        assert_eq!(watching.outside.folders(), before + 1);
        std::fs::remove_dir(&folder).unwrap();
        watching.drop_vanished();
        assert_eq!(watching.outside.folders(), before);
    }

    #[test]
    fn files_of_many_folders_outside_share_one_watcher_and_each_is_reported() {
        const FOLDERS: usize = 12;
        let project = tempfile::tempdir().unwrap();
        let outside = tempfile::tempdir().unwrap();
        let (delivered, deliveries) = mpsc::channel();
        let watched = Watched {
            root: project.path(),
            framework: None,
            others: &[],
            ignored: &[],
            generated: None,
        };
        let mut watching =
            watch(&watched, move |delivery| delivered.send(delivery).is_ok()).unwrap();
        let before = watching.outside.folders();
        let mut inputs = Vec::new();
        for i_folder in 0..FOLDERS {
            let folder = outside.path().join(format!("package{i_folder}"));
            std::fs::create_dir(&folder).unwrap();
            let input = folder.join("data.txt");
            std::fs::write(&input, "one").unwrap();
            let sibling = folder.join("other.txt");
            std::fs::write(&sibling, "one").unwrap();
            watching.cover(&input);
            inputs.push((input, sibling));
        }
        assert_eq!(watching.outside.folders(), before + FOLDERS);
        assert_eq!(watching.outside.watchers(), 1);
        for (input, sibling) in &inputs {
            std::fs::write(input, "two").unwrap();
            std::fs::write(sibling, "two").unwrap();
        }
        let mut seen = BTreeSet::new();
        let is_missing = |seen: &BTreeSet<PathBuf>| seen.len() < FOLDERS;
        while is_missing(&seen) {
            let Delivery { batch, .. } = deliveries.recv_timeout(DELIVERY_WAIT).unwrap();
            seen.extend(batch.unwrap().paths);
        }
        for (input, sibling) in &inputs {
            assert!(seen.contains(input));
            assert!(!seen.contains(sibling), "a file nobody covers was reported");
        }
    }

    #[test]
    fn many_folders_outside_are_served_by_few_watches_and_each_is_reported() {
        const FOLDERS: usize = 40;
        let project = tempfile::tempdir().unwrap();
        let outside = tempfile::tempdir().unwrap();
        let (delivered, deliveries) = mpsc::channel();
        let watched = Watched {
            root: project.path(),
            framework: None,
            others: &[],
            ignored: &[],
            generated: None,
        };
        let mut watching =
            watch(&watched, move |delivery| delivered.send(delivery).is_ok()).unwrap();
        let before = watching.outside.folders();
        let mut inputs = Vec::new();
        for i_folder in 0..FOLDERS {
            let folder = outside
                .path()
                .join(format!("group{}", i_folder % 4))
                .join(format!("package{i_folder}"));
            std::fs::create_dir_all(&folder).unwrap();
            let input = folder.join("data.txt");
            std::fs::write(&input, "one").unwrap();
            let sibling = folder.join("other.txt");
            std::fs::write(&sibling, "one").unwrap();
            watching.cover(&input);
            inputs.push((input, sibling));
        }
        assert!(watching.outside.watches() <= OUTSIDE_WATCH_LIMIT);
        assert_eq!(watching.outside.folders(), before + FOLDERS);
        // Asked again, nothing is noted or watched anew
        for (input, _) in &inputs {
            watching.cover(input);
        }
        assert!(watching.outside.watches() <= OUTSIDE_WATCH_LIMIT);
        for (input, sibling) in &inputs {
            std::fs::write(input, "two").unwrap();
            std::fs::write(sibling, "two").unwrap();
        }
        let mut seen = BTreeSet::new();
        let is_missing = |seen: &BTreeSet<PathBuf>| seen.len() < FOLDERS;
        while is_missing(&seen) {
            let Delivery { batch, .. } = deliveries.recv_timeout(DELIVERY_WAIT).unwrap();
            seen.extend(batch.unwrap().paths);
        }
        for (input, sibling) in &inputs {
            assert!(seen.contains(input));
            assert!(!seen.contains(sibling), "a file nobody covers was reported");
        }
    }

    #[test]
    fn a_covered_file_outside_the_watched_folders_is_reported() {
        let project = tempfile::tempdir().unwrap();
        let outside = tempfile::tempdir().unwrap();
        let input = outside.path().join("data.txt");
        std::fs::write(&input, "one").unwrap();
        let (delivered, deliveries) = mpsc::channel();
        let watched = Watched {
            root: project.path(),
            framework: None,
            others: &[],
            ignored: &[],
            generated: None,
        };
        let mut watching =
            watch(&watched, move |delivery| delivered.send(delivery).is_ok()).unwrap();
        watching.cover(&input);
        std::fs::write(&input, "two").unwrap();
        let Delivery { batch, .. } = deliveries.recv_timeout(DELIVERY_WAIT).unwrap();
        assert!(batch.unwrap().paths.contains(&input));
    }
    #[test]
    fn a_framework_rebuild_with_pauses_is_one_batch_after_it_has_been_quiet() {
        let project = tempfile::tempdir().unwrap();
        let outside = tempfile::tempdir().unwrap();
        let built = outside.path().join("dist");
        std::fs::create_dir(&built).unwrap();
        let (delivered, deliveries) = mpsc::channel();
        let watched = Watched {
            root: project.path(),
            framework: Some(&built),
            others: &[],
            ignored: &[],
            generated: None,
        };
        let _watching = watch(&watched, move |delivery| delivered.send(delivery).is_ok()).unwrap();
        // A pause shorter than the quiet period, as the build's writes have between them
        let pause = FRAMEWORK_QUIET / PAUSES_PER_QUIET;
        for name in ["a.js", "b.js", "c.js"] {
            std::fs::write(built.join(name), name).unwrap();
            thread::sleep(pause);
            let is_early = deliveries
                .try_recv()
                .is_ok_and(|found| found.batch.is_some());
            assert!(
                !is_early,
                "delivered in the middle of the rebuild, after {name}"
            );
        }
        let Delivery { batch, .. } = deliveries.recv_timeout(DELIVERY_WAIT).unwrap();
        let paths = batch.unwrap().paths;
        for name in ["a.js", "b.js", "c.js"] {
            assert!(paths.contains(&built.join(name)), "{name}");
        }
    }
}
