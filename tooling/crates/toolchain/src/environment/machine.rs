//! The OS, home folder and environment a lookup reads, as Node reports them.

use std::collections::BTreeMap;

use serde::Deserialize;

use crate::javascript::path::join;

/// The values of `process.platform` the package treats apart; anything else is handled as Linux.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(from = "String")]
pub(crate) enum Platform {
    Windows,
    Mac,
    Linux,
}

impl From<String> for Platform {
    fn from(name: String) -> Self {
        match name.as_str() {
            "win32" => Self::Windows,
            "darwin" => Self::Mac,
            _ => Self::Linux,
        }
    }
}

/// The machine a lookup runs on.
#[derive(Debug, Deserialize)]
pub(crate) struct Machine {
    pub(crate) platform: Platform,
    pub(crate) home: String,
    pub(crate) env: BTreeMap<String, String>,
}

impl Machine {
    /// An environment variable. Windows ignores the case of its name, as `process.env` does there.
    pub(crate) fn variable(&self, name: &str) -> Option<&str> {
        if let Some(value) = self.env.get(name) {
            return Some(value);
        }
        if !cfg!(windows) {
            return None;
        }
        self.env
            .iter()
            .find(|(key, _)| key.eq_ignore_ascii_case(name))
            .map(|(_, value)| value.as_str())
    }

    /// A variable that names a folder, or else the folder at `fallback` under the home folder.
    pub(crate) fn folder_or_home(&self, variable: &str, fallback: &[&str]) -> String {
        if let Some(folder) = self.variable(variable) {
            return folder.to_owned();
        }
        self.under_home(fallback)
    }

    /// The folder at `parts` under the home folder.
    pub(crate) fn under_home(&self, parts: &[&str]) -> String {
        join(&[&[self.home.as_str()], parts].concat())
    }
}

/// The input of a lookup about one IDE: `{ ideHome, machine }`.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct IdeOnMachine {
    pub(crate) ide_home: String,
    pub(crate) machine: Machine,
}

#[cfg(test)]
pub(crate) fn windows_machine(home: &str, env: &[(&str, &str)]) -> Machine {
    Machine {
        platform: Platform::Windows,
        home: home.to_owned(),
        env: env
            .iter()
            .map(|(key, value)| ((*key).to_owned(), (*value).to_owned()))
            .collect(),
    }
}
