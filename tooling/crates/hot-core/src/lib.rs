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
mod hold;
mod module_id;
pub mod protocol;
mod server;
mod session;

pub use cli::outside_folders;
pub use code::naming::name_around;
pub use code::slice::FingerprintCache;
pub use config::{
    canonical, define, Config, Define, Defines, Finish, Mapping, ModuleFormat, Profile,
};
pub use error::{Error, Result};
pub use files::graph::Boundary;
pub use files::package::{Package, Packages};
pub use module_id::ModuleId;
pub use problem_feed::Source as ProblemSource;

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

/// Returns served `JavaScript` whose imports of what `is_commonjs` names read their bindings off the
/// default export, which is all a bundler gives of a `CommonJS` module: for a host that serves
/// such dependencies as ES modules. `export * from` one takes the names `names_of` gives.
///
/// # Errors
///
/// When the code does not parse.
pub fn bind_commonjs(
    id: &ModuleId,
    code: &str,
    is_commonjs: impl Fn(&str) -> bool,
    names_of: impl Fn(&str) -> Vec<String>,
) -> Result<String> {
    code::transform::interop::bind_commonjs(id, code, is_commonjs, names_of)
}

/// Returns served `JavaScript` that reads each name it imports from what `is_live` names as a
/// property of that module's default export, at every use: for a default export that always has
/// the names of the newest version, such as a CSS module's.
///
/// # Errors
///
/// When the code does not parse.
pub fn bind_live(id: &ModuleId, code: &str, is_live: impl Fn(&str) -> bool) -> Result<String> {
    code::transform::live::bind_live(id, code, is_live)
}

/// The `jsxImportSource` of the `tsconfig.json` in `root`.
pub fn jsx_import_source(root: &Path) -> Option<String> {
    files::resolve::jsx_import_source(root)
}

/// Whether the file of a dependency is `CommonJS`, so a host that bundles it must
/// [`bind_commonjs`] the imports of it.
pub fn is_commonjs(file: &Path, code: &str) -> bool {
    code::transform::interop::is_commonjs(file, code)
}

/// A script as `JavaScript`, its imports as written: for a host that is asked to compile one.
///
/// # Errors
///
/// When the code does not parse.
pub fn strip_types(id: &ModuleId, source: &str) -> Result<String> {
    let extension = id.as_path().extension().and_then(|found| found.to_str());
    let language = match extension {
        Some("tsx") => code::transform::Language::Tsx,
        Some("ts" | "mts") => code::transform::Language::TypeScript,
        _ => code::transform::Language::JavaScript,
    };
    // A map is written only where something is rewritten: keeping every specifier is such a rewrite
    let mut keep = |specifier: &str| Ok(specifier.to_owned());
    code::transform::transform(id, source, language, &Defines::default(), Some(&mut keep))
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
    server::serve(config, None, None, input, output)
}

/// [`serve`], telling the problem feed of the project (`problem-feed`) of the updates that fail
/// under `source`'s name.
///
/// # Errors
///
/// As [`serve`].
pub fn serve_telling(
    config: Config,
    source: ProblemSource,
    input: impl BufRead + Send + 'static,
    output: impl Write,
) -> Result<()> {
    server::serve(config, None, Some(source), input, output)
}

/// The problem feed's name of a server program, for those it knows.
fn problem_source(program: &str) -> Option<ProblemSource> {
    match program {
        "svelte-hot" => Some(ProblemSource::SvelteHot),
        "web-hot" => Some(ProblemSource::WebHot),
        _ => None,
    }
}

/// The fingerprint of what the exported values of the `--input` files are made from (see
/// `tooling/PROTOCOL.md`), with the same arguments as [`run`] takes after `fingerprint`.
///
/// # Errors
///
/// When the arguments name no project, or a source does not parse.
pub fn fingerprint(profile: Profile, arguments: impl IntoIterator<Item = OsString>) -> Result<u64> {
    fingerprint_cached(&mut FingerprintCache::default(), profile, arguments)
}

/// [`fingerprint`] that keeps what it parsed in `cache`, so the next call parses only the files
/// whose text changed. The result is the one [`fingerprint`] gives.
///
/// # Errors
///
/// When the arguments name no project, or a source does not parse.
pub fn fingerprint_cached(
    cache: &mut FingerprintCache,
    profile: Profile,
    arguments: impl IntoIterator<Item = OsString>,
) -> Result<u64> {
    let (config, inputs) = cli::parse(arguments, profile)?;
    code::slice::fingerprint(cache, &config, &inputs)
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
    run_program(program, profile, None, arguments)
}

/// [`run`], with every script passed through `finish` before it is served.
pub fn run_finishing(
    program: &str,
    profile: Profile,
    finish: Finish,
    arguments: impl IntoIterator<Item = OsString>,
) -> ExitCode {
    run_program(program, profile, Some(finish), arguments)
}

fn run_program(
    program: &str,
    profile: Profile,
    finish: Option<Finish>,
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
            server::serve(
                config,
                finish,
                problem_source(program),
                input,
                io::stdout().lock(),
            )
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
