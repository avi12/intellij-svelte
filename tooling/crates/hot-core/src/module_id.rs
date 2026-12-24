//! The identity of a project module.

use std::fmt;
use std::path::Path;
use std::sync::Arc;

use serde::{Deserialize, Deserializer, Serialize, Serializer};

use crate::error::{Error, Result};

const DEPENDENCY_DIRECTORY: &str = "/node_modules/";
const QUERY_START: char = '?';
const TYPESCRIPT: [&str; 3] = ["ts", "mts", "tsx"];

/// What an import asks of a file instead of running it.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Query {
    /// `?raw`: the file's text.
    Raw,
    /// `?text`: the file's text as `with { type: "text" }` reads it.
    Text,
    /// `?url`: where the file is.
    Url,
}

impl Query {
    const ALL: [Self; 3] = [Self::Raw, Self::Text, Self::Url];

    const fn name(self) -> &'static str {
        match self {
            Self::Raw => "raw",
            Self::Text => "text",
            Self::Url => "url",
        }
    }

    /// `specifier` asking this of its file, after what it asks already.
    pub(crate) fn asked_of(self, specifier: &str) -> String {
        let separator = if specifier.contains(QUERY_START) {
            '&'
        } else {
            QUERY_START
        };
        format!("{specifier}{separator}{}", self.name())
    }

    /// The query the server answers itself among the `&` separated parts of `text`, which may start
    /// with `?`.
    pub(crate) fn parse(text: &str) -> Option<Self> {
        let mut parts = text.trim_start_matches(QUERY_START).split('&');
        // `?worker&url` asks for a worker's address, which the bundler answers, not for the file's own
        let is_worker = parts.clone().any(|part| WORKER_HOSTS.contains(&part));
        if is_worker {
            return None;
        }
        parts.find_map(|part| Self::ALL.into_iter().find(|query| query.name() == part))
    }
}

/// The queries that make an import a worker, whose other parts are the worker's.
const WORKER_HOSTS: [&str; 2] = ["worker", "sharedworker"];

/// An absolute file path written with forward slashes, with the import's query after it, if it
/// had one: `?raw`, `?text` and `?url` are the server's to answer, any other is the host's compiler's.
/// The text is shared, so a clone of an id costs no copy of it.
#[derive(Debug, Clone, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub struct ModuleId(Arc<str>);

impl Serialize for ModuleId {
    fn serialize<S: Serializer>(&self, serializer: S) -> std::result::Result<S::Ok, S::Error> {
        serializer.serialize_str(&self.0)
    }
}

impl<'de> Deserialize<'de> for ModuleId {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> std::result::Result<Self, D::Error> {
        String::deserialize(deserializer).map(|text| Self(text.into()))
    }
}

impl ModuleId {
    /// The id of a file.
    ///
    /// # Errors
    ///
    /// When the path is not Unicode.
    pub fn from_path(path: &Path) -> Result<Self> {
        let Some(text) = path.to_str() else {
            return Err(Error::ModulePath(path.to_path_buf()));
        };
        Ok(Self(text.replace('\\', "/").into()))
    }

    /// The id with the query of an import, which may start with `?`.
    pub(crate) fn with_query(self, query: Option<&str>) -> Self {
        let query = query.map(|text| text.trim_start_matches(QUERY_START));
        let Some(query) = query.filter(|text| !text.is_empty()) else {
            return self;
        };
        Self(format!("{}{QUERY_START}{query}", self.0).into())
    }

    /// Whether both ids hold one shared text, not two equal ones.
    #[cfg(test)]
    pub(crate) fn shares_text_with(&self, other: &Self) -> bool {
        Arc::ptr_eq(&self.0, &other.0)
    }

    /// The id as text.
    pub fn as_str(&self) -> &str {
        &self.0
    }

    /// The file the module is read from.
    pub fn as_path(&self) -> &Path {
        Path::new(self.split().0)
    }

    pub(crate) fn query(&self) -> Option<Query> {
        self.split().1.and_then(Query::parse)
    }

    pub(crate) fn has_query(&self) -> bool {
        self.split().1.is_some()
    }

    fn split(&self) -> (&str, Option<&str>) {
        match self.0.split_once(QUERY_START) {
            Some((file, query)) => (file, Some(query)),
            None => (&self.0, None),
        }
    }

    /// Whether a host that does not have the server serve its dependencies imports this one
    /// itself: all but what an import asks about, and TypeScript, whose types no runtime strips
    /// under `node_modules`.
    pub(crate) fn is_imported_by_host(&self) -> bool {
        self.is_dependency() && !self.has_query() && !self.is_typescript()
    }

    /// Whether the file's name says it holds types to strip.
    pub(crate) fn is_typescript(&self) -> bool {
        self.as_path()
            .extension()
            .and_then(|found| found.to_str())
            .is_some_and(|extension| TYPESCRIPT.contains(&extension))
    }

    /// Whether the module is an installed dependency.
    pub(crate) fn is_dependency(&self) -> bool {
        self.0.contains(DEPENDENCY_DIRECTORY)
    }

    /// Whether this is `ancestor` itself, with or without a query, or a file under it.
    pub(crate) fn is_within(&self, ancestor: &Self) -> bool {
        self.0
            .strip_prefix(&*ancestor.0)
            .is_some_and(|rest| rest.is_empty() || rest.starts_with(['/', QUERY_START]))
    }
}

impl fmt::Display for ModuleId {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str(&self.0)
    }
}

#[cfg(test)]
mod tests {
    use crate::module_id::Query;

    #[test]
    fn a_worker_import_keeps_its_other_parts_for_the_bundler() {
        assert_eq!(Query::parse("?worker&url"), None);
        assert_eq!(Query::parse("?url&sharedworker"), None);
        assert_eq!(Query::parse("?v=1&url"), Some(Query::Url));
        assert_eq!(Query::parse("?v=1&text"), Some(Query::Text));
    }
}
