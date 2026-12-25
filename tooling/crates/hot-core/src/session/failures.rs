//! The modules that do not build, each said once on the terminal: a failure is met again by whoever
//! asks for the module next, such as a page that opens after the server has read all its modules.

use std::collections::HashMap;

use crate::error::Error;
use crate::module_id::ModuleId;

/// What was said of the modules that do not build, until they change or build.
#[derive(Debug, Default)]
pub(super) struct Failures {
    said: HashMap<ModuleId, String>,
}

impl Failures {
    /// Says why a module does not build, unless that was the last thing said of it.
    pub(super) fn say(&mut self, id: &ModuleId, error: &Error) {
        let message = error.to_string();
        if self.is_said(id, &message) {
            return;
        }
        eprintln!("hot-core: {message}");
        self.said.insert(id.clone(), message);
    }

    fn is_said(&self, id: &ModuleId, message: &str) -> bool {
        self.said.get(id).is_some_and(|said| said == message)
    }

    /// Has the next failure of a module said, as it changed or built.
    pub(super) fn forget(&mut self, id: &ModuleId) {
        self.said.remove(id);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_failure_is_said_again_only_when_it_is_another_or_the_module_changed() {
        let mut failures = Failures::default();
        let id: ModuleId = ModuleId::from_path(std::path::Path::new("C:/app/main.js")).unwrap();
        failures.say(&id, &Error::Compile("first".to_owned()));
        assert!(failures.is_said(&id, "first"));
        assert!(!failures.is_said(&id, "second"));
        failures.forget(&id);
        assert!(!failures.is_said(&id, "first"));
    }
}
