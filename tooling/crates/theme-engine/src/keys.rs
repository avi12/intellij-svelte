//! The keys a theme may use, read as data from the generated TypeScript typings
//! (`bun run gen:theme`), so there is one table and nothing is copied by hand.

use std::collections::HashSet;
use std::sync::LazyLock;

const THEME_KEYS: &str = include_str!(concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../../../src/theme/generated/theme-keys.ts"
));

const THEME_TYPES: &str = include_str!(concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../../../src/theme/types.ts"
));

// The quoted strings of a list that starts on the line holding `opening` and ends with `]`.
fn listed(opening: &str) -> Vec<String> {
    THEME_KEYS
        .lines()
        .skip_while(|line| !line.starts_with(opening))
        .skip(1)
        .take_while(|line| !line.starts_with(']'))
        .filter_map(|line| serde_json::from_str(line.trim().trim_end_matches(',')).ok())
        .collect()
}

fn set_of(opening: &str) -> HashSet<String> {
    listed(opening).into_iter().collect()
}

/// The keys of `ui`.
pub(crate) static UI_KEYS: LazyLock<HashSet<String>> =
    LazyLock::new(|| set_of("export const THEME_UI_KEYS"));

/// The keys of `ui["*"]`, in the order an error lists them.
pub(crate) static WILDCARD_KEYS: LazyLock<Vec<String>> =
    LazyLock::new(|| listed("export const THEME_WILDCARD_KEYS"));

/// The named colours of an editor colour scheme.
pub(crate) static EDITOR_COLOR_KEYS: LazyLock<HashSet<String>> =
    LazyLock::new(|| set_of("export const EDITOR_COLOR_KEYS"));

/// The text attributes of an editor colour scheme.
pub(crate) static TEXT_ATTRIBUTES_KEYS: LazyLock<HashSet<String>> =
    LazyLock::new(|| set_of("export const TEXT_ATTRIBUTES_KEYS"));

/// The ids of the IDE's own themes: the values of `ThemeParent`.
pub(crate) static PARENT_THEMES: LazyLock<Vec<String>> = LazyLock::new(|| {
    THEME_TYPES
        .lines()
        .skip_while(|line| !line.starts_with("export const ThemeParent"))
        .skip(1)
        .take_while(|line| !line.starts_with('}'))
        .filter_map(|line| {
            let (_, value) = line.trim().split_once(": \"")?;
            value.split_once('"').map(|(name, _)| name.to_owned())
        })
        .collect()
});

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_every_table() {
        assert!(UI_KEYS.contains("Button.arc"));
        assert!(WILDCARD_KEYS.iter().any(|key| key == "selectionBackground"));
        assert!(EDITOR_COLOR_KEYS.contains("SELECTION_BACKGROUND"));
        assert!(TEXT_ATTRIBUTES_KEYS.contains("DEFAULT_KEYWORD"));
        assert!(PARENT_THEMES.iter().any(|name| name == "Islands Dark"));
        assert!(PARENT_THEMES.iter().any(|name| name == "Darcula"));
    }
}
