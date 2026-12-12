use std::sync::Arc;
use std::thread;

use super::*;
use crate::schema::Severity;
use crate::store::rotated_file;

const LARGE: u64 = 1024 * 1024;
const WRITERS: usize = 8;
const EACH: usize = 40;
const SHARING: usize = 4;
const SHARED_EACH: usize = 25;
const ROTATIONS: usize = 40;
const SMALL_CAP: u64 = 2048;

fn report(title: &str) -> Report<'_> {
    Report {
        source: Source::FrameworkBuild,
        cause: Cause::Transient,
        title,
        detail: "src/a.ts:6:10 - error TS2307: Cannot find module './b'",
    }
}

fn lines(file: &Path) -> Vec<Problem> {
    read(file)
        .unwrap()
        .lines()
        .map(|line| serde_json::from_str(line).unwrap())
        .collect()
}

#[test]
fn a_raised_problem_names_its_place_and_goes_to_both_feeds() {
    let folder = tempfile::tempdir().unwrap();
    let feed = Feed::in_folder(folder.path(), "plugin", LARGE);
    feed.raise(&report("Build error in src/a.ts"));
    let written = lines(&feed.plugin_file);
    assert_eq!(written.len(), 1);
    let problem = &written[0];
    assert_eq!(problem.file.as_deref(), Some("src/a.ts"));
    assert_eq!((problem.line, problem.column), (Some(6), Some(10)));
    assert_eq!(problem.code.as_deref(), Some("TS2307"));
    assert_eq!(problem.severity, Severity::Error);
    assert_eq!(lines(feed.machine_file.as_deref().unwrap()), written);
}

#[test]
fn the_same_problem_is_written_once_and_a_recovery_only_when_one_stands() {
    let folder = tempfile::tempdir().unwrap();
    let feed = Feed::in_folder(folder.path(), "plugin", LARGE);
    feed.recover(Source::FrameworkBuild, Cause::Transient);
    assert_eq!(lines(&feed.plugin_file).len(), 0);
    feed.raise(&report("one"));
    feed.raise(&report("one"));
    feed.raise(&report("two"));
    assert_eq!(lines(&feed.plugin_file).len(), 2);
    assert_eq!(unresolved(&read(&feed.plugin_file).unwrap()).len(), 1);
    feed.recover(Source::FrameworkBuild, Cause::Transient);
    let written = lines(&feed.plugin_file);
    assert_eq!(written.len(), 3);
    assert_eq!(written[2].state, State::Recovered);
    assert_eq!(written[2].title, "two");
    assert_eq!(unresolved(&read(&feed.plugin_file).unwrap()).len(), 0);
    feed.recover(Source::FrameworkBuild, Cause::Transient);
    assert_eq!(lines(&feed.plugin_file).len(), 3);
}

#[test]
fn a_start_recovers_what_its_sources_left_standing() {
    let folder = tempfile::tempdir().unwrap();
    let feed = Feed::in_folder(folder.path(), "plugin", LARGE);
    feed.raise(&report("build"));
    let held = Report {
        source: Source::HostSwap,
        cause: Cause::Held,
        ..report("held")
    };
    feed.raise(&held);
    feed.recover_sources(&[Source::FrameworkBuild]);
    let standing = unresolved(&read(&feed.plugin_file).unwrap());
    assert_eq!(standing.len(), 1);
    assert_eq!(standing[0].severity, Severity::Warning);
}

#[test]
fn writers_in_parallel_never_tear_a_line() {
    let folder = tempfile::tempdir().unwrap();
    let handles: Vec<_> = (0..WRITERS)
        .map(|writer| {
            // Each writer serves its own plugin, as several `dev` runs do, into one machine feed
            let feed = Arc::new(Feed::in_folder(folder.path(), &format!("p{writer}"), LARGE));
            thread::spawn(move || {
                for i_count in 0..EACH {
                    feed.raise(&report(&format!("{writer}-{i_count}")));
                }
            })
        })
        .collect();
    for handle in handles {
        handle.join().unwrap();
    }
    let machine = lines(&folder.path().join(MACHINE_FEED));
    assert_eq!(machine.len(), WRITERS * EACH);
    assert_eq!(
        unresolved(&read(&folder.path().join(MACHINE_FEED)).unwrap()).len(),
        WRITERS
    );
}

#[test]
fn processes_sharing_one_plugin_feed_keep_every_line() {
    let folder = tempfile::tempdir().unwrap();
    let handles: Vec<_> = (0..SHARING)
        .map(|writer| {
            let feed = Feed::in_folder(folder.path(), "shared", LARGE);
            thread::spawn(move || {
                for i_count in 0..SHARED_EACH {
                    let source = [Source::SvelteHot, Source::WebHot][writer % 2];
                    let title = format!("{writer}-{i_count}");
                    feed.raise(&Report {
                        source,
                        ..report(&title)
                    });
                }
            })
        })
        .collect();
    for handle in handles {
        handle.join().unwrap();
    }
    let feed = Feed::in_folder(folder.path(), "shared", LARGE);
    assert_eq!(lines(&feed.plugin_file).len(), SHARING * SHARED_EACH);
}

#[test]
fn a_full_feed_rotates_and_carries_what_stands() {
    let folder = tempfile::tempdir().unwrap();
    let cap = SMALL_CAP;
    let feed = Feed::in_folder(folder.path(), "plugin", cap);
    let held = Report {
        source: Source::HostSwap,
        cause: Cause::Held,
        ..report("held classes")
    };
    feed.raise(&held);
    for i_count in 0..ROTATIONS {
        feed.raise(&report(&format!("error {i_count}")));
        feed.recover(Source::FrameworkBuild, Cause::Transient);
    }
    feed.raise(&report("last"));
    let size = std::fs::metadata(&feed.plugin_file).unwrap().len();
    assert!(size <= cap, "{size} > {cap}");
    assert!(rotated_file(&feed.plugin_file).exists());
    let standing = unresolved(&read(&feed.plugin_file).unwrap());
    let titles: Vec<&str> = standing
        .iter()
        .map(|problem| problem.title.as_str())
        .collect();
    assert_eq!(titles, ["held classes", "last"]);
}
