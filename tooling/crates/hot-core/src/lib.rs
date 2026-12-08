//! The core of a hot swapping dev server, neutral about the editor and the framework: it owns
//! watching, resolution, TypeScript stripping, `import.meta.glob` and `import.meta.env`, the module
//! graph and propagation. The host at the other end of the pipes runs the modules and compiles what
//! only it can. The messages between them are [`protocol`]; what differs between frameworks is a
//! [`Profile`].

use std::ffi::OsString;
use std::io::{self, BufRead, Write};
use std::path::Path;
use std::process::ExitCode;

mod cli;
mod code;
mod config;
mod error;
mod files;
mod module_id;
pub mod protocol;
mod server;
mod session;

pub use cli::outside_folders;
pub use config::{canonical, define, Config, Define, Defines, Mapping, Profile};
pub use error::{Error, Result};
pub use files::graph::Boundary;
pub use module_id::ModuleId;

/// Returns the `JavaScript` of a served module with each import specifier, each literal dynamic one
/// and each dependency of `import.meta.hot.accept` replaced by what `rewrite` gives: for a host
/// whose runtime names modules differently, such as by URL. Such a host answers JSON as
/// `JavaScript`, so `with { type: "json" }` is taken out.
///
/// # Errors
///
/// When the code does not parse, or `rewrite` fails.
pub fn rewrite_imports(
    id: &ModuleId,
    code: &str,
    mut rewrite: impl FnMut(&str) -> Result<String>,
) -> Result<String> {
    code::transform::transform(
        id,
        code,
        code::transform::Language::JavaScriptByUrl,
        &Defines::default(),
        Some(&mut rewrite),
    )
}

/// Serves a project to the host: reads its messages from `input`, one JSON value per line, and
/// writes the server's to `output`. Returns once `input` ends.
///
/// # Errors
///
/// When the project cannot be watched, or `output` can no longer be written.
pub fn serve(
    config: Config,
    input: impl BufRead + Send + 'static,
    output: impl Write,
) -> Result<()> {
    server::serve(config, input, output)
}

/// The fingerprint of what the exported values of the `--input` files are made from (see
/// `tooling/PROTOCOL.md`), with the same arguments as [`run`] takes after `fingerprint`.
///
/// # Errors
///
/// When the arguments name no project, or a source does not parse.
pub fn fingerprint(profile: Profile, arguments: impl IntoIterator<Item = OsString>) -> Result<u64> {
    let (config, inputs) = cli::parse(arguments, profile)?;
    code::slice::fingerprint(&config, &inputs)
}

/// The first argument that asks for a project's fingerprint (see [`run`]).
const FINGERPRINT_COMMAND: &str = "fingerprint";

/// A whole server program: reads the command line, then serves over stdin and stdout until stdin
/// ends. Failures are reported on stderr under `program`'s name.
pub fn run(
    program: &str,
    profile: Profile,
    arguments: impl IntoIterator<Item = OsString>,
) -> ExitCode {
    let mut arguments = arguments.into_iter().peekable();
    // `fingerprint` answers one question and ends, instead of serving
    let is_fingerprint = arguments
        .next_if(|first| first == FINGERPRINT_COMMAND)
        .is_some();
    let served = if is_fingerprint {
        fingerprint(profile, arguments).and_then(|found| {
            let written = writeln!(io::stdout().lock(), "{found:016x}");
            written.map_err(|source| Error::file(Path::new("."), source))
        })
    } else {
        cli::parse(arguments, profile).and_then(|(config, _)| {
            let input = io::BufReader::new(io::stdin());
            serve(config, input, io::stdout().lock())
        })
    };
    let Err(error) = served else {
        return ExitCode::SUCCESS;
    };
    eprintln!("{program}: {error}");
    if matches!(error, Error::Usage(_)) {
        eprintln!("usage: {program} {}", cli::ARGUMENTS);
    }
    ExitCode::FAILURE
}
