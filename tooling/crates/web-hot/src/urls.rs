//! The URL of everything served, and the id behind a URL.

use std::path::Path;

use percent_encoding::{
    percent_decode_str, utf8_percent_encode, AsciiSet, CONTROLS, NON_ALPHANUMERIC,
};

/// Project modules: `/@m/<page>/<absolute path>`, so a relative URL of a module is its neighbour.
pub(crate) const MODULES: &str = "/@m/";
/// Pre-bundled dependencies.
pub(crate) const DEPENDENCIES: &str = "/@dep/";
/// Files named by a stylesheet or a `?url` import.
pub(crate) const FILES: &str = "/@file/";
/// Kept: `/` separates, and `:` follows a Windows drive.
const ENCODED: &AsciiSet = &CONTROLS
    .add(b' ')
    .add(b'"')
    .add(b'#')
    .add(b'%')
    .add(b'<')
    .add(b'>')
    .add(b'?')
    .add(b'`')
    .add(b'{')
    .add(b'}');

pub(crate) fn encode(path: &str) -> String {
    utf8_percent_encode(path, ENCODED).to_string()
}

pub(crate) fn decode(path: &str) -> Option<String> {
    percent_decode_str(path)
        .decode_utf8()
        .ok()
        .map(std::borrow::Cow::into_owned)
}

/// A module id's path and its query (`raw`, `url`, or one the compiler knows).
pub(crate) fn split(id: &str) -> (&str, Option<&str>) {
    id.split_once('?')
        .map_or((id, None), |(path, query)| (path, Some(query)))
}

/// The part of a query that says what `with { type }` asked for.
const TYPE: &str = "type=";

/// What `with { type }` of an import asks for, and the module it asks it of: both are forms of one module of the core,
/// which knows no attributes.
pub(crate) fn typed(id: &str) -> Option<(String, &str)> {
    let (path, query) = split(id);
    let parts = || query.unwrap_or_default().split('&');
    let kind = parts().find_map(|part| part.strip_prefix(TYPE))?;
    let others: Vec<&str> = parts().filter(|part| !part.starts_with(TYPE)).collect();
    let module = if others.is_empty() {
        path.to_owned()
    } else {
        format!("{path}?{}", others.join("&"))
    };
    Some((module, kind))
}

/// The module of the core that `id` is a form of.
pub(crate) fn module_behind(id: &str) -> String {
    typed(id).map_or_else(|| id.to_owned(), |(module, _)| module)
}

/// The URL of a page's module, at one version of it.
pub(crate) fn module_url(page: usize, id: &str, version: &str) -> String {
    let (path, query) = split(id);
    // Its own `&` and `=` must not read as the URL's
    let query = query.map_or_else(String::new, |query| {
        format!("&q={}", utf8_percent_encode(query, NON_ALPHANUMERIC))
    });
    format!("{MODULES}{page}/{}?v={version}{query}", encode(path))
}

/// The page and the module id of a URL under [`MODULES`], the query being the URL's.
pub(crate) fn module_of(path: &str, query: &str) -> Option<(usize, String)> {
    let (page, file) = path.strip_prefix(MODULES)?.split_once('/')?;
    let mut id = decode(file)?;
    if let Some(asked) = query.split('&').find_map(|part| part.strip_prefix("q=")) {
        id.push('?');
        id.push_str(&decode(asked)?);
    }
    Some((page.parse().ok()?, id))
}

/// A path with forward slashes, as ids write them.
pub(crate) fn slashed(path: &Path) -> String {
    path.to_string_lossy().replace('\\', "/")
}

#[cfg(test)]
mod tests {
    use crate::urls::*;

    #[test]
    fn a_typed_import_is_a_form_of_the_module() {
        assert_eq!(
            typed("C:/a.css?type=css"),
            Some(("C:/a.css".to_owned(), "css"))
        );
        assert_eq!(
            typed("C:/a.json?v=1&type=json"),
            Some(("C:/a.json?v=1".to_owned(), "json"))
        );
        assert_eq!(typed("C:/a.json"), None);
        assert_eq!(module_behind("C:/a.json"), "C:/a.json");
    }

    #[test]
    fn a_module_url_leads_back_to_its_id() {
        let id = "C:/my project/a#b.svg?raw";
        let url = module_url(2, id, "x-1");
        let (path, query) = url.split_once('?').unwrap();
        assert_eq!(path, "/@m/2/C:/my%20project/a%23b.svg");
        assert_eq!(module_of(path, query), Some((2, id.to_owned())));
        let id = "C:/p/a.svg?component&size=2";
        let url = module_url(0, id, "x-1");
        let (path, query) = url.split_once('?').unwrap();
        assert_eq!(module_of(path, query), Some((0, id.to_owned())));
    }
}
