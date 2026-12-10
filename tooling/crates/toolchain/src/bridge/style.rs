//! How a generated module names what it imports, which differs inside this package and in a
//! plugin's own project.

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum ImportStyle {
    /// The checked-in typings: everything is named through the package's own `#src/` alias.
    Package,
    /// Typings written into a plugin's project: relative to each other, and the package's typings
    /// through its exports.
    Project,
}

impl ImportStyle {
    /// The module that exports the `JavaObject` and `Topic` types.
    pub(crate) const fn types_module(self) -> &'static str {
        match self {
            Self::Package => "#src/bridge/types.js",
            Self::Project => "intellij-svelte/bridge",
        }
    }

    /// The module that exports `javaClass`.
    pub(crate) const fn java_class_module(self) -> &'static str {
        match self {
            Self::Package => "#src/bridge/typed/java-class.js",
            Self::Project => "intellij-svelte/bridge",
        }
    }

    /// The specifier a module (by its path without extension) imports another with.
    pub(crate) fn specifier(self, from: &str, to: &str, is_external: bool) -> String {
        match self {
            Self::Package => format!("#src/bridge/generated/{to}.js"),
            Self::Project if is_external => format!("intellij-svelte/bridge/types/{to}.js"),
            Self::Project => format!("{}.ts", relative(from, to)),
        }
    }
}

/// The path of the module `to` from the folder of the module `from`, starting with `./` or `../`.
fn relative(from: &str, to: &str) -> String {
    let folder: Vec<&str> = from
        .rsplit_once('/')
        .map_or_else(Vec::new, |(folder, _)| folder.split('/').collect());
    let target: Vec<&str> = to.split('/').collect();
    let shared = folder
        .iter()
        .zip(&target)
        .take_while(|(left, right)| left == right)
        .count();
    let upward = std::iter::repeat_n("..", folder.len() - shared);
    let down = target.iter().skip(shared).copied();
    let parts: Vec<&str> = upward.chain(down).collect();
    let path = parts.join("/");
    if path.starts_with('.') {
        return path;
    }
    format!("./{path}")
}

#[cfg(test)]
mod tests {
    use crate::bridge::style::relative;

    #[test]
    fn a_module_is_named_from_the_folder_of_the_one_that_imports_it() {
        assert_eq!(relative("com/x/A", "com/x/B"), "./B");
        assert_eq!(relative("com/x/A", "com/y/B"), "../y/B");
        assert_eq!(relative("A", "com/B"), "./com/B");
    }
}
