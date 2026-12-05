//! The command line.

use std::ffi::OsString;
use std::path::PathBuf;

use hot_core::{canonical, define, outside_folders, Define, Defines, Mapping};

use crate::error::{Error, Result};

/// The usage line.
pub(crate) const USAGE: &str = "--root <project> --pages <folder> --port <number> \
    [--alias <prefix>=<path>] [--define <name>=<expression>] [--watch <folder>] [--public <folder>] [--route <url suffix>=<file>] \
    [--node <executable>]";
const ASSIGNMENT: char = '=';
const DEFAULT_NODE: &str = "node";

/// What one server serves.
#[derive(Debug)]
pub(crate) struct Args {
    /// The project: dependencies resolve from it, and its files are watched.
    pub(crate) root: PathBuf,
    /// The folder the root of the server's URLs is.
    pub(crate) pages: PathBuf,
    pub(crate) port: u16,
    pub(crate) aliases: Vec<Mapping>,
    /// Vite's `define`, as written, for the dependencies' bundler.
    pub(crate) define_pairs: Vec<Define>,
    /// The same, checked, for the transform of the pages' own modules.
    pub(crate) defines: Defines,
    /// Folders outside the root that hold sources of the pages.
    pub(crate) watched: Vec<PathBuf>,
    /// Files served as they are.
    pub(crate) public: Option<PathBuf>,
    /// URL path suffixes answered by one file each.
    pub(crate) routes: Vec<Mapping>,
    /// The Node executable the Svelte compiler runs in.
    pub(crate) node: String,
}

#[derive(Default)]
struct Given {
    root: Option<PathBuf>,
    pages: Option<PathBuf>,
    port: Option<u16>,
    aliases: Vec<Mapping>,
    defines: Vec<Define>,
    watched: Vec<PathBuf>,
    public: Option<PathBuf>,
    routes: Vec<Mapping>,
    node: Option<String>,
}

impl Given {
    fn set(&mut self, flag: &str, value: OsString) -> Result<()> {
        match flag {
            "--root" => self.root = Some(canonical(&PathBuf::from(value))?),
            "--pages" => self.pages = Some(canonical(&PathBuf::from(value))?),
            "--port" => self.port = Some(port(&text(flag, value)?)?),
            "--alias" => self.aliases.push(mapping(flag, value)?),
            "--define" => self.defines.push(define(&text(flag, value)?)?),
            "--watch" => self.watched.push(canonical(&PathBuf::from(value))?),
            // A project without the folder has no public files yet
            "--public" => self.public = Some(value.into()),
            "--route" => {
                let (suffix, file) = mapping(flag, value)?;
                self.routes.push((suffix, canonical(&file)?));
            }
            "--node" => self.node = Some(text(flag, value)?),
            _ => return Err(Error::Usage(format!("unknown argument {flag}"))),
        }
        Ok(())
    }
}

fn text(flag: &str, value: OsString) -> Result<String> {
    value
        .into_string()
        .map_err(|_| Error::Usage(format!("{flag} needs Unicode text")))
}

fn port(value: &str) -> Result<u16> {
    value
        .parse()
        .map_err(|_| Error::Usage(format!("--port needs a port number, not {value}")))
}

fn mapping(flag: &str, value: OsString) -> Result<Mapping> {
    let value = text(flag, value)?;
    value
        .split_once(ASSIGNMENT)
        .map(|(from, to)| (from.to_owned(), PathBuf::from(to)))
        .ok_or_else(|| Error::Usage(format!("{flag} needs <name>=<path>")))
}

fn required<T>(value: Option<T>, flag: &str) -> Result<T> {
    value.ok_or_else(|| Error::Usage(format!("{flag} is required")))
}

impl Args {
    pub(crate) fn parse(arguments: impl IntoIterator<Item = OsString>) -> Result<Self> {
        let mut given = Given::default();
        let mut remaining = arguments.into_iter();
        while let Some(flag) = remaining.next() {
            let flag = text("an argument", flag)?;
            let Some(value) = remaining.next() else {
                return Err(Error::Usage(format!("{flag} needs a value")));
            };
            given.set(&flag, value)?;
        }
        let root = required(given.root, "--root")?;
        let mut watched = given.watched;
        watched.extend(outside_folders(&root, &given.aliases));
        Ok(Self {
            root,
            pages: required(given.pages, "--pages")?,
            port: required(given.port, "--port")?,
            aliases: given.aliases,
            defines: Defines::new(&given.defines)?,
            define_pairs: given.defines,
            watched,
            public: given.public,
            routes: given.routes,
            node: given.node.unwrap_or_else(|| DEFAULT_NODE.to_owned()),
        })
    }
}

#[cfg(test)]
mod tests {
    use std::ffi::OsString;

    use crate::args::Args;

    #[test]
    fn watches_the_aliased_folders_outside_the_root() {
        let here = env!("CARGO_MANIFEST_DIR");
        let alias = format!("@={here}/..");
        let root = format!("{here}/src");
        let arguments = [
            "--root", &root, "--pages", &root, "--port", "1", "--alias", &alias,
        ];
        let parsed = Args::parse(arguments.iter().map(OsString::from)).unwrap();
        assert_eq!(parsed.watched.len(), 1);
    }

    #[test]
    fn names_what_is_missing_or_unknown() {
        let parse = |arguments: &[&str]| {
            let arguments = arguments.iter().map(OsString::from);
            Args::parse(arguments).unwrap_err().to_string()
        };
        assert_eq!(parse(&[]), "--root is required");
        assert_eq!(parse(&["--defines", "a"]), "unknown argument --defines");
        assert_eq!(
            parse(&["--define", "a"]),
            "--define needs <name>=<expression>, not a"
        );
        assert_eq!(parse(&["--port", "x"]), "--port needs a port number, not x");
    }
}
