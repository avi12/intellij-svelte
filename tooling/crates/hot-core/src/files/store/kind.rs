//! What an import is decides how it becomes runnable code.

use crate::code::transform::Language;
use crate::module_id::{ModuleId, Query};

const SCRIPTS: [(&str, Language); 5] = [
    (".ts", Language::TypeScript),
    (".tsx", Language::Tsx),
    (".mts", Language::TypeScript),
    (".js", Language::JavaScript),
    (".mjs", Language::JavaScript),
];

/// How a module becomes runnable code.
#[derive(Debug, Clone, Copy)]
pub(super) enum Kind {
    /// The core transforms it.
    Script(Language),
    /// The host says what an import of it is, or that there is none.
    Compiled,
    /// Its text or place, whatever the file is.
    Queried(Query),
}

impl Kind {
    /// `compiled_suffixes` name the files the host compiles although they end like a script.
    pub(super) fn for_module(id: &ModuleId, compiled_suffixes: &[String]) -> Self {
        if let Some(query) = id.query() {
            return Self::Queried(query);
        }
        // What any other query asks of the file is the host's to know
        if id.has_query() {
            return Self::Compiled;
        }
        let ends_with = |suffix: &str| id.as_str().ends_with(suffix);
        if compiled_suffixes.iter().any(|suffix| ends_with(suffix)) {
            return Self::Compiled;
        }
        SCRIPTS
            .iter()
            .find(|(suffix, _)| ends_with(suffix))
            .map_or(Self::Compiled, |(_, language)| Self::Script(*language))
    }

    /// The language of the text that is served: the compiler's output is JavaScript whatever it
    /// was given.
    pub(super) const fn served_language(self) -> Language {
        match self {
            Self::Script(language) => language,
            Self::Compiled | Self::Queried(_) => Language::JavaScript,
        }
    }
}
