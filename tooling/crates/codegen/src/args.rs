//! The command line.

use std::ffi::OsString;
use std::path::PathBuf;

use codegen::{Generator, Mode};

const GENERATORS: [(&str, Generator); 7] = [
    ("wire", Generator::Wire),
    ("sniff", Generator::Sniff),
    ("theme", Generator::Theme),
    ("manifest", Generator::Manifest),
    ("extensions", Generator::Extensions),
    ("icons", Generator::Icons),
    ("bridge", Generator::Bridge),
];
const CHECK: &str = "--check";
const IDE: &str = "--ide";
const ROOT: &str = "--root";
/// `bun run` hands the separator over with the arguments after it.
const SEPARATOR: &str = "--";
const USAGE: &str = "usage: codegen <wire|sniff|theme|manifest|extensions|icons|bridge> [--check] \
                     [--ide <IDE folder>]... [--root <repository>]";

pub(crate) struct Args {
    pub(crate) generator: Generator,
    pub(crate) mode: Mode,
    pub(crate) root: PathBuf,
    /// The IDE folders (or, for a model, cached build numbers) in the order given.
    pub(crate) ides: Vec<String>,
}

impl Args {
    pub(crate) fn parse(mut arguments: impl Iterator<Item = OsString>) -> Result<Self, String> {
        let name = arguments.next().ok_or(USAGE)?;
        let generator = GENERATORS
            .iter()
            .find(|(known, _)| name == *known)
            .map(|(_, generator)| *generator)
            .ok_or(USAGE)?;
        let mut parsed = Self {
            generator,
            mode: Mode::Write,
            root: PathBuf::from("."),
            ides: Vec::new(),
        };
        while let Some(argument) = arguments.next() {
            let mut value = || arguments.next().ok_or(USAGE);
            match argument.to_str() {
                Some(CHECK) => parsed.mode = Mode::Check,
                Some(ROOT) => parsed.root = PathBuf::from(value()?),
                Some(IDE) if !matches!(generator, Generator::Wire | Generator::Sniff) => {
                    let ide = value()?
                        .into_string()
                        .map_err(|ide| format!("{} is not a path", ide.display()))?;
                    parsed.ides.push(ide);
                }
                Some(SEPARATOR) => {}
                _ => {
                    return Err(format!("unknown argument {}\n{USAGE}", argument.display()));
                }
            }
        }
        Ok(parsed)
    }
}
