//! Getting a sandbox run's plugin into the test IDE: rejoining the one that holds it, joining the
//! one another plugin started, or starting it.

use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

use crate::build::process::{self, GradleTask, Priority};
use crate::error::{Error, Result};
use crate::host::failure::Failure;
use crate::host::live_apply::Changes;
use crate::jvm::attach::hot::{hand_before_start, rewrite_installed};
use crate::jvm::attach::install::sandbox_jar;
use crate::jvm::attach::swap::{forget_handed, name_installed};
use crate::jvm::attach::test_ide::{self, Guest};
use crate::session::deploy::Classes;
use crate::session::handover::{is_agent_running, Sandbox};
use crate::session::{gradle_exit, Session};

const JOIN_TIMEOUT: Duration = Duration::from_secs(60);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Entry {
    /// An IDE already holds this plugin.
    Rejoin,
    /// The test IDE runs, without this plugin.
    Join,
    Start,
}

const fn entry(has_plugin: bool, is_ide_running: bool) -> Entry {
    match (has_plugin, is_ide_running) {
        (true, _) => Entry::Rejoin,
        (false, true) => Entry::Join,
        (false, false) => Entry::Start,
    }
}

impl Session<'_> {
    pub(super) fn enter_sandbox(&mut self) -> Result<Sandbox> {
        let test_ide = self.report.test_ide.clone().ok_or_else(|| {
            Error::Failed("the preparing step named no test IDE folder".to_owned())
        })?;
        let has_plugin = is_agent_running(&self.report);
        let entered = match entry(has_plugin, test_ide::is_running(&test_ide)) {
            Entry::Rejoin => {
                println!("Rejoining the IDE that runs this plugin");
                self.catch_up()?;
                Sandbox::Adopted
            }
            Entry::Join => {
                self.join(&test_ide)?;
                Sandbox::Adopted
            }
            Entry::Start => self.start(&test_ide)?,
        };
        println!("The test IDE stays open when `dev` stops, and `dev --sandbox` joins it again");
        self.priority = Priority::Background;
        Ok(entered)
    }

    /// Brings a running host up to the project as just prepared, without writing a jar it loaded.
    fn catch_up(&mut self) -> Result<()> {
        let classes = self.swap_sandbox()?;
        if let Classes::BuildFailed(failure) = classes {
            return self.say_pending(failure);
        }
        let Some((waiting, renewed)) = classes.waiting_and_renewed() else {
            return Ok(());
        };
        let is_moved = waiting.as_ref().is_some_and(Failure::is_host_moved);
        if is_moved {
            return waiting.map_or(Ok(()), |failure| self.say_pending(failure));
        }
        let files: Vec<String> = self.running.snapshot.keys().cloned().collect();
        let changes = Changes {
            files: &files,
            is_code_old: waiting.is_some(),
            renewed: &renewed,
        };
        self.apply_live(&changes, Instant::now(), waiting.as_ref())?;
        waiting.map_or(Ok(()), |failure| self.say_pending(failure))
    }

    /// Builds the plugin into its own sandbox folder; false when Gradle failed, which it said.
    fn build_plugin(&self) -> Result<bool> {
        let gradle = process::gradle(&self.report, GradleTask::PrepareSandbox, self.priority);
        Ok(process::pass_through(gradle)?.success())
    }

    fn built_jar(&self) -> Option<PathBuf> {
        sandbox_jar(&self.report.host_directory, &self.report.plugin_name)
    }

    fn join(&self, test_ide: &Path) -> Result<()> {
        // A jar handed over in an earlier run is older code than the build the IDE loads now
        forget_handed(&self.report.exchange);
        let is_built = self.build_plugin()?;
        let Some(jar) = self.built_jar().filter(|_| is_built) else {
            return Err(Error::Failed("the plugin did not build".to_owned()));
        };
        if self.options.is_hot_fields {
            rewrite_installed(&jar)?;
        }
        let exchange = &self.report.exchange;
        std::fs::create_dir_all(exchange).map_err(|source| Error::file(exchange, source))?;
        name_installed(exchange, &jar)?;
        let Some(plugin_folder) = jar.parent().and_then(Path::parent) else {
            return Err(Error::Failed(format!("{} is in no plugin", jar.display())));
        };
        let is_project_named = self.options.forwarded.iter().any(|flag| flag == "--open");
        let project = self.report.ide_arguments.first();
        let guest = Guest {
            name: &self.report.plugin_name,
            exchange,
            plugin_folder,
            project: project.filter(|_| is_project_named).map(String::as_str),
        };
        println!("Loading the plugin into the running test IDE");
        test_ide::join(test_ide, &guest, JOIN_TIMEOUT)
    }

    fn start(&self, test_ide: &Path) -> Result<Sandbox> {
        // A jar handed over in an earlier run is older code than the build the IDE starts with now
        forget_handed(&self.report.exchange);
        // A failed build is left to the launch task, which says why
        let is_built = self.build_plugin()?;
        let jar = self
            .built_jar()
            .filter(|_| is_built && self.options.is_hot_fields);
        if let Some(jar) = jar {
            hand_before_start(&self.report.exchange, &jar)?;
        }
        let task = GradleTask::TestIdeLaunch;
        let status = process::pass_through(process::gradle(&self.report, task, self.priority))?;
        if !status.success() {
            return Err(gradle_exit(task, status.code()));
        }
        let host = &self.report.host_directory;
        test_ide::start(host, test_ide, &self.report.ide_arguments).map(Sandbox::Spawned)
    }
}

#[cfg(test)]
mod tests {
    use crate::session::sandbox::{entry, Entry};

    #[test]
    fn a_running_ide_is_never_started_again() {
        assert_eq!(entry(true, true), Entry::Rejoin);
        assert_eq!(entry(true, false), Entry::Rejoin);
        assert_eq!(entry(false, true), Entry::Join);
        assert_eq!(entry(false, false), Entry::Start);
    }
}
