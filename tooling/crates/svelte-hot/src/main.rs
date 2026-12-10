//! The `svelte-hot` binary: the Svelte dev server, which is `hot-core` behind a command line and a
//! profile. It speaks to its parent over stdin and stdout, as `tooling/PROTOCOL.md` describes.

use std::ffi::OsString;
use std::io::{self, Read, Write};
use std::process::ExitCode;

/// The first argument that asks for one module's classes to be made reachable, instead of serving:
/// `classes <id>` reads `JavaScript` from stdin and writes it to stdout.
const CLASSES_COMMAND: &str = "classes";

fn rewrite_classes(id: Option<OsString>) -> io::Result<()> {
    let Some(id) = id.and_then(|id| id.into_string().ok()) else {
        let usage = format!("usage: svelte-hot {CLASSES_COMMAND} <id>");
        return Err(io::Error::new(io::ErrorKind::InvalidInput, usage));
    };
    let mut source = String::new();
    io::stdin().lock().read_to_string(&mut source)?;
    let rewritten = svelte_hot::reachable_classes(&source, &id);
    let code = rewritten.as_deref().unwrap_or(&source);
    io::stdout().lock().write_all(code.as_bytes())
}

fn main() -> ExitCode {
    let mut arguments = std::env::args_os().skip(1).peekable();
    let is_rewrite = arguments
        .next_if(|first| first == CLASSES_COMMAND)
        .is_some();
    if !is_rewrite {
        let profile = svelte_hot::profile();
        let finish = svelte_hot::finish_module;
        return hot_core::run_finishing("svelte-hot", profile, finish, arguments);
    }
    let Err(error) = rewrite_classes(arguments.next()) else {
        return ExitCode::SUCCESS;
    };
    eprintln!("svelte-hot: {error}");
    ExitCode::FAILURE
}
