//! The folders a run and the IDE talk through. There are two, and in the developer's own IDE they
//! are not one: the agent serves every plugin of an IDE, so it answers in a folder of that IDE,
//! while the plugin's host reads and writes the folder its build was told of. A file in the wrong
//! one is never read, and nothing says so.

use std::path::{Path, PathBuf};

use hotswap_agent::exchange::ANSWER_FILE;

use crate::error::{Error, Result};
use crate::jvm::attach::install::swap_folder;
use crate::report::Report;

/// The two folders of a run, which a sandbox makes one.
#[derive(Debug, Clone)]
pub(crate) struct Exchange {
    /// Where the IDE's hot-swap agent takes classes and answers.
    pub(crate) agent: PathBuf,
    /// What the plugin's host reads and writes: the edits to apply, what its app says and how it is.
    pub(crate) host: PathBuf,
}

impl Exchange {
    pub(crate) fn for_run(report: &Report) -> Self {
        let host = report.exchange.clone();
        let agent = report.plugins_folder.as_deref().map_or_else(
            || host.clone(),
            |plugins| swap_folder(plugins, &report.plugin_name),
        );
        Self { agent, host }
    }

    /// Lets the host hear of the agent's last answer, by which it renews what the old code made
    /// (`host/.../dev/SwapRedraw.kt`).
    pub(crate) fn tell_host(&self) -> Result<()> {
        let is_one_folder = self.agent == self.host;
        if is_one_folder {
            return Ok(());
        }
        let answer = self.agent.join(ANSWER_FILE);
        let said = std::fs::read(&answer).map_err(|source| Error::file(&answer, source))?;
        replace(&self.host.join(ANSWER_FILE), &said)
    }
}

/// Writes a file whole: the host reads it whenever it changes.
pub(crate) fn replace(file: &Path, content: &[u8]) -> Result<()> {
    let pending = file.with_extension("tmp");
    std::fs::write(&pending, content).map_err(|source| Error::file(&pending, source))?;
    std::fs::rename(&pending, file).map_err(|source| Error::file(file, source))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::report;

    fn exchange(agent: &Path, host: &Path) -> Exchange {
        Exchange {
            agent: agent.to_path_buf(),
            host: host.to_path_buf(),
        }
    }

    #[test]
    fn the_host_of_the_developers_own_ide_hears_of_a_swap_in_its_own_folder() {
        let (agent, host) = (tempfile::tempdir().unwrap(), tempfile::tempdir().unwrap());
        std::fs::write(agent.path().join(ANSWER_FILE), "1 ok redefined=2 added=0").unwrap();

        exchange(agent.path(), host.path()).tell_host().unwrap();

        let heard = std::fs::read_to_string(host.path().join(ANSWER_FILE)).unwrap();
        assert_eq!(heard, "1 ok redefined=2 added=0");
    }

    #[test]
    fn a_sandbox_has_one_folder_and_nothing_to_carry_over() {
        let folder = tempfile::tempdir().unwrap();
        exchange(folder.path(), folder.path()).tell_host().unwrap();
        assert!(!folder.path().join(ANSWER_FILE).exists());
    }

    #[test]
    fn only_the_agent_of_an_attached_run_answers_in_a_folder_of_the_ide() {
        let example = concat!(env!("CARGO_MANIFEST_DIR"), "/tests/report.json");
        let mut report = report::read(example.as_ref()).unwrap();
        report.plugins_folder = None;
        let sandbox = Exchange::for_run(&report);
        assert_eq!(sandbox.agent, sandbox.host);

        report.plugins_folder = Some(PathBuf::from("ide/plugins"));
        let attached = Exchange::for_run(&report);
        assert_eq!(attached.host, report.exchange);
        assert_ne!(attached.agent, attached.host);
    }
}
