//! The Node addon every intellij-svelte plugin ships.
//!
//! `src/native-addon` loads it; in a dev run a rebuild is swapped into the running plugin. Its exports are
//! stand-ins until the engines move in: a version and a small stateful class.

use napi_derive::napi;

/// The addon's version, which the loader logs and a swap test tells builds apart by.
#[napi]
#[must_use]
pub fn addon_version() -> String {
    env!("CARGO_PKG_VERSION").to_owned()
}

/// Repeats what it is given, counting the calls: state that lives in the addon and is lost on a swap.
#[napi]
#[derive(Default)]
pub struct Echo {
    calls: u32,
}

#[napi]
impl Echo {
    /// An echo that has answered nothing yet.
    #[napi(constructor)]
    #[must_use]
    pub fn new() -> Self {
        Self::default()
    }

    /// Returns `text` prefixed with how many calls this one makes.
    #[napi]
    pub fn say(&mut self, mut text: String) -> String {
        self.calls = self.calls.saturating_add(1);
        text.insert_str(0, &format!("{}: ", self.calls));
        text
    }
}

#[cfg(test)]
mod tests {
    use crate::Echo;

    #[test]
    fn counts_calls() {
        let mut echo = Echo::new();
        assert_eq!(echo.say("a".to_owned()), "1: a");
        assert_eq!(echo.say("b".to_owned()), "2: b");
    }
}
