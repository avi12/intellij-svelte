//! What a run watches, which grows when an edit of the config names another folder.

use std::path::PathBuf;
use std::sync::mpsc::Receiver;

use notify::RecommendedWatcher;

use crate::error::Result;
use crate::jvm::attach::install::swap_folder;
use crate::report::Report;
use crate::session::batch::Trees;
use crate::session::{app_problems, console};
use crate::watch::content::Contents;
use crate::watch::Wake;
use hotswap_agent::exchange::ANSWER_FILE;

/// The folder the host and the app write into, which the IDE's agent answers in.
pub(super) fn exchange_of(report: &Report) -> PathBuf {
    report.plugins_folder.as_deref().map_or_else(
        || report.exchange.clone(),
        |plugins| swap_folder(plugins, &report.plugin_name),
    )
}

/// What wakes the loop: the files the app, the agent and the other processes of the run write, which
/// the loop reads when they change instead of on a timer.
fn wake_for(report: &Report) -> Wake {
    let records = problem_feed::records_folder(&report.sources.root);
    // The folders may not exist yet: a watcher cannot watch what is not there
    for folder in [&records, &exchange_of(report)] {
        let _ = std::fs::create_dir_all(folder);
    }
    let names = [console::APP_LOG, app_problems::FILE, ANSWER_FILE]
        .into_iter()
        .chain(problem_feed::RECORD_FILES)
        .collect();
    Wake {
        folders: vec![records, exchange_of(report)],
        names,
    }
}

pub(super) struct Watching {
    pub(super) trees: Trees,
    pub(super) contents: Contents,
    watcher: RecommendedWatcher,
}

impl Watching {
    /// Watches what the report names, and says where the events arrive.
    pub(super) fn start(report: &Report) -> Result<(Self, Receiver<PathBuf>)> {
        let trees = Trees::from_report(report);
        let (watcher, events) = crate::watch::watch(&trees.all, wake_for(report))?;
        let mut contents = Contents::default();
        contents.scan(&trees.all);
        let watching = Self {
            trees,
            contents,
            watcher,
        };
        Ok((watching, events))
    }

    /// Watches the folders among `folders` that are not watched yet.
    pub(super) fn follow(&mut self, folders: &[PathBuf]) -> Result<()> {
        for tree in self.trees.add_plugin_folders(folders) {
            crate::watch::add(&mut self.watcher, &tree)?;
            self.contents.scan(std::slice::from_ref(&tree));
            println!("Now watching {} too", tree.path.display());
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use crate::report;
    use crate::session::watching::Watching;

    #[test]
    fn a_folder_the_config_comes_to_name_is_watched_once() {
        let example = concat!(env!("CARGO_MANIFEST_DIR"), "/tests/report.json");
        let report = report::read(example.as_ref()).unwrap();
        let (mut watching, _events) = Watching::start(&report).unwrap();
        let known = watching.trees.all.len();
        let added = tempfile::tempdir().unwrap();
        let folders = [added.path().to_path_buf()];
        watching.follow(&folders).unwrap();
        watching.follow(&folders).unwrap();
        assert_eq!(watching.trees.all.len(), known + 1);
    }
}
