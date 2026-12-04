//! `import.meta.env`, as Vite fills it: the mode, and the prefixed variables of the project's
//! `.env` files and of the process.

use std::collections::BTreeMap;
use std::path::Path;

use serde_json::{Map, Value};

use crate::config::Profile;

const PRODUCTION: &str = "production";
const BASE_URL: &str = "/";

/// The object `import.meta.env` stands for, written as JavaScript.
pub(super) struct Environment {
    literal: String,
}

impl Environment {
    /// Later files win over earlier ones, and the process wins over every file.
    pub(super) fn load(root: &Path, profile: &Profile) -> Self {
        let mode = &profile.mode;
        let files = [
            ".env".to_owned(),
            ".env.local".to_owned(),
            format!(".env.{mode}"),
            format!(".env.{mode}.local"),
        ];
        let mut variables = BTreeMap::new();
        for file in files {
            variables.extend(read(&root.join(file)));
        }
        variables.extend(std::env::vars_os().filter_map(|(name, value)| {
            Some((name.into_string().ok()?, value.into_string().ok()?))
        }));
        variables.retain(|name, _| name.starts_with(&profile.env_prefix));
        let mut object: Map<String, Value> = variables
            .into_iter()
            .map(|(name, value)| (name, Value::String(value)))
            .collect();
        let is_production = mode == PRODUCTION;
        object.insert("BASE_URL".to_owned(), BASE_URL.into());
        object.insert("MODE".to_owned(), mode.as_str().into());
        object.insert("DEV".to_owned(), (!is_production).into());
        object.insert("PROD".to_owned(), is_production.into());
        object.insert("SSR".to_owned(), false.into());
        Self {
            literal: Value::Object(object).to_string(),
        }
    }

    pub(super) fn literal(&self) -> &str {
        &self.literal
    }
}

/// The variables of one file, none when there is no file. A line that does not parse is reported
/// and the rest kept.
fn read(file: &Path) -> Vec<(String, String)> {
    let Ok(lines) = dotenvy::from_path_iter(file) else {
        return Vec::new();
    };
    lines
        .filter_map(|line| {
            line.map_err(|error| eprintln!("hot-core: {}: {error}", file.display()))
                .ok()
        })
        .collect()
}
