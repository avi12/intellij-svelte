//! The dev server of browser pages. `hot-core` watches, resolves, strips
//! types and says what to swap; this serves it over HTTP, pre-bundles dependencies and pushes
//! updates to the open pages, which are never reloaded.

use std::ffi::OsString;
use std::io::BufRead;
use std::process::ExitCode;
use std::sync::Arc;
use std::thread;

use crate::app::App;
use crate::args::{Args, USAGE};
use crate::error::{Error, Result};
use crate::wire::ToPage;

mod app;
mod args;
mod bundle;
mod error;
mod remount;
mod serve;
mod urls;
mod wire;

/// The line of standard input that says a public file changed, before its path from the public folder.
const PUBLIC_CHANGED: &str = "public ";

/// A whole server program: reads the command line, then serves until its standard input ends. It
/// prints the server's address once it listens. Failures are reported on stderr under `program`'s
/// name.
pub fn run(program: &str, arguments: impl IntoIterator<Item = OsString>) -> ExitCode {
    let Err(error) = serve(arguments) else {
        return ExitCode::SUCCESS;
    };
    eprintln!("{program}: {error}");
    if matches!(error, Error::Usage(_)) {
        eprintln!("usage: {program} {USAGE}");
    }
    ExitCode::FAILURE
}

fn serve(arguments: impl IntoIterator<Item = OsString>) -> Result<()> {
    let args = Args::parse(arguments)?;
    let app = Arc::new(App::new(args)?);
    serve::http::listen(&app)?;
    if let Some(remote) = &app.args.remote {
        // Once, on stderr: standard output carries the origin, and the token is not for logs
        eprintln!(
            "web-hot: remote access on {}:{}; every request needs the token {} (as ?token=, an              Authorization: Bearer or X-Web-Hot-Token header, or the cookie the first answer sets)",
            remote.bind,
            app.args.port,
            remote.access.token()
        );
    }
    // The parent holds the other end of stdin: its end is the end of the server
    let served = Arc::clone(&app);
    let ended = thread::spawn(move || {
        for line in std::io::stdin()
            .lock()
            .lines()
            .map_while(std::io::Result::ok)
        {
            if let Some(path) = line.strip_prefix(PUBLIC_CHANGED) {
                served.notify(&ToPage::Public {
                    path: path.to_owned(),
                });
            }
        }
    });
    println!("{}", app.origin());
    ended.join().map_err(|_| Error::Stopped("the input reader"))
}
