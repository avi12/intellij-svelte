//! The URL of everything served, and the id behind a URL.

use std::path::{Path, PathBuf};

use percent_encoding::{percent_decode_str, utf8_percent_encode, AsciiSet, CONTROLS};
use url::Url;

/// Project modules: `/@m/<page>/<absolute path>`, so a relative URL of a module is its neighbour.
pub(crate) const MODULES: &str = "/@m/";
/// Pre-bundled dependencies.
pub(crate) const DEPENDENCIES: &str = "/@dep/";
/// Files named by a stylesheet or a `?url` import.
pub(crate) const FILES: &str = "/@file/";
/// The prefix the core gives a dependency, before its file URL.
const EXTERNAL: &str = "external:";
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

/// A module id's path and its query (`raw`, `url`).
pub(crate) fn split(id: &str) -> (&str, Option<&str>) {
    id.split_once('?')
        .map_or((id, None), |(path, query)| (path, Some(query)))
}

/// The URL of a page's module, at one version of it.
pub(crate) fn module_url(page: usize, id: &str, version: &str) -> String {
    let (path, query) = split(id);
    let query = query.map_or_else(String::new, |query| format!("&q={query}"));
    format!("{MODULES}{page}/{}?v={version}{query}", encode(path))
}

/// The page and the module id of a URL under [`MODULES`], the query being the URL's.
pub(crate) fn module_of(path: &str, query: &str) -> Option<(usize, String)> {
    let (page, file) = path.strip_prefix(MODULES)?.split_once('/')?;
    let mut id = decode(file)?;
    if let Some(asked) = query.split('&').find_map(|part| part.strip_prefix("q=")) {
        id.push('?');
        id.push_str(asked);
    }
    Some((page.parse().ok()?, id))
}

/// The file of a specifier the core left to the runtime.
pub(crate) fn dependency_file(specifier: &str) -> Option<PathBuf> {
    let url = specifier.strip_prefix(EXTERNAL)?;
    Url::parse(url).ok()?.to_file_path().ok()
}

/// A path with forward slashes, as ids write them.
pub(crate) fn slashed(path: &Path) -> String {
    path.to_string_lossy().replace('\\', "/")
}

#[cfg(test)]
mod tests {
    use crate::urls::*;

    #[test]
    fn a_module_url_leads_back_to_its_id() {
        let id = "C:/my project/a#b.svg?raw";
        let url = module_url(2, id, "x-1");
        let (path, query) = url.split_once('?').unwrap();
        assert_eq!(path, "/@m/2/C:/my%20project/a%23b.svg");
        assert_eq!(module_of(path, query), Some((2, id.to_owned())));
    }
}
