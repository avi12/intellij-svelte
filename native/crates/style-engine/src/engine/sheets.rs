//! The registered stylesheets, in the order their files were first registered.

use std::sync::Arc;

use indexmap::IndexMap;
use rayon::prelude::*;

use crate::stylesheet::{parse_stylesheet, Stylesheet};

/// A stylesheet as it arrives.
#[derive(Debug, Clone, Copy)]
pub struct Source<'a> {
    /// The file it came from.
    pub file: &'a str,
    /// Its text.
    pub css: &'a str,
    /// The component's scope class.
    pub scope: Option<&'a str>,
}

#[derive(Debug, Default)]
pub(crate) struct Sheets {
    by_file: IndexMap<String, Arc<Stylesheet>>,
    pub(crate) list: Vec<Arc<Stylesheet>>,
}

impl Sheets {
    fn refresh(&mut self) {
        self.list = self.by_file.values().cloned().collect();
    }

    pub(crate) fn set_all(&mut self, sources: &[Source<'_>]) {
        let parsed: Vec<Stylesheet> = sources
            .par_iter()
            .map(|source| parse_stylesheet(source.css, source.file, source.scope))
            .collect();
        for sheet in parsed {
            self.by_file.insert(sheet.file.clone(), Arc::new(sheet));
        }

        self.refresh();
    }

    pub(crate) fn remove(&mut self, file: &str) -> bool {
        let is_removed = self.by_file.shift_remove(file).is_some();
        self.refresh();
        is_removed
    }

    pub(crate) fn uses_host_states(&self) -> bool {
        self.list
            .iter()
            .flat_map(|sheet| sheet.rules.iter())
            .any(|rule| rule.selectors.iter().any(|selector| selector.is_stateful))
    }

    pub(crate) fn uses_relational_selectors(&self) -> bool {
        self.list.iter().any(|sheet| sheet.has_relational)
    }
}
