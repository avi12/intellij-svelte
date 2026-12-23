//! How the plugin's app is doing in each project of the IDE, as its host sees it
//! (`host/.../dev/exchange/DevAppStates.kt`). A swap that went well says nothing of an app that
//! never got through to the new host, so the status names both.

use std::fmt;
use std::path::Path;

use serde::{Deserialize, Serialize};

/// The file the host writes into its exchange folder.
pub const APPS_FILE: &str = "apps.json";

/// Whether the app runs.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum AppState {
    /// Its process was started and has not greeted the host yet.
    Starting,
    /// It greeted the host: what the user sees is the app's.
    Running,
    /// It ended, or the host refused it: every place it fills says why instead.
    Failed,
}

/// The app of one open project.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct App {
    /// The project's name.
    pub project: String,
    /// Whether it runs.
    pub state: AppState,
    /// The protocol version it greeted the host with, if it did.
    #[serde(default)]
    pub protocol: Option<String>,
    /// Why it failed.
    #[serde(default)]
    pub reason: Option<String>,
}

impl fmt::Display for App {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        let Self {
            project, reason, ..
        } = self;
        match self.state {
            AppState::Starting => write!(formatter, "app starting in {project}"),
            AppState::Running => write!(formatter, "app running in {project}"),
            AppState::Failed => {
                let why = reason.as_deref().and_then(|text| text.lines().next());
                write!(
                    formatter,
                    "app DOWN in {project}: {}",
                    why.unwrap_or("no reason given")
                )
            }
        }
    }
}

/// The apps of the IDE whose host writes into `exchange`; none when the IDE is closed, or its host
/// is from before it wrote this.
pub fn read_apps(exchange: &Path) -> Vec<App> {
    std::fs::read_to_string(exchange.join(APPS_FILE))
        .ok()
        .and_then(|text| serde_json::from_str(&text).ok())
        .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_dead_app_is_named_with_its_reason() {
        let folder = tempfile::tempdir().unwrap();
        std::fs::write(
            folder.path().join(APPS_FILE),
            r#"[{"project":"shop","state":"running","protocol":"50","reason":null},
{"project":"edge","state":"failed","protocol":null,"reason":"speaks 50, the host 49\nmore"}]"#,
        )
        .unwrap();
        let said: Vec<String> = read_apps(folder.path())
            .iter()
            .map(ToString::to_string)
            .collect();
        assert_eq!(
            said,
            [
                "app running in shop",
                "app DOWN in edge: speaks 50, the host 49"
            ]
        );
    }

    #[test]
    fn a_host_that_writes_none_has_none() {
        assert_eq!(read_apps(Path::new("no/such/folder")), []);
    }
}
