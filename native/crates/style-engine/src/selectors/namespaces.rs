//! What the names of a selector are read against: the `@namespace` rules of its stylesheet.

use std::collections::HashMap;

/// The namespace the components are in, as HTML elements are.
const HTML_NAMESPACE: &str = "http://www.w3.org/1999/xhtml";

/// The `@namespace` rules of a stylesheet: whether a component can be in what each names.
#[derive(Debug, Clone, Default)]
pub(crate) struct Namespaces {
    default: Option<String>,
    prefixes: HashMap<String, String>,
}

impl Namespaces {
    /// Adds a rule; without a prefix it is the namespace of every tag that names none.
    pub(crate) fn declare(&mut self, prefix: Option<&str>, url: &str) {
        match prefix {
            Some(prefix) => {
                self.prefixes.insert(prefix.to_owned(), url.to_owned());
            }
            None => self.default = Some(url.to_owned()),
        }
    }

    /// The namespace a tag without a prefix is in when it is not that of the components.
    pub(crate) fn foreign_default(&self) -> Option<&str> {
        self.default.as_deref().filter(|url| *url != HTML_NAMESPACE)
    }

    /// Whether the prefix names the namespace of the components; `None` for one no rule declares.
    pub(crate) fn is_of_components(&self, prefix: &str) -> Option<bool> {
        self.prefixes.get(prefix).map(|url| url == HTML_NAMESPACE)
    }
}
