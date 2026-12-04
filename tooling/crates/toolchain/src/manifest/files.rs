//! The files the build places in the host project: where they go and what they hold.

use serde::{Deserialize, Serialize};

/// The folders of the host project the build writes into.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum HostPlace {
    /// The plugin's resources: `plugin.xml`, bundles, themes.
    Resources,
    /// The generated Kotlin.
    Kotlin,
    /// The bundled app the host runs.
    App,
}

impl HostPlace {
    /// The folder, relative to the host project.
    pub const fn path(self) -> &'static str {
        match self {
            Self::Resources => "src/main/resources",
            Self::Kotlin => "src/main/kotlin",
            Self::App => "app",
        }
    }
}

/// A file the build places in the host project: written from text, or copied from the project.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(untagged, deny_unknown_fields)]
pub enum PlannedFile {
    /// A file written from text.
    Text {
        /// Where it goes, relative to the host project.
        to: String,
        /// What it holds.
        text: String,
    },
    /// A file or folder copied as it is.
    Copy {
        /// The absolute path it is copied from.
        from: String,
        /// Where it goes, relative to the host project.
        to: String,
    },
}
