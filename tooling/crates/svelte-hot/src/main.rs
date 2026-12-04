//! The `svelte-hot` binary: the Svelte dev server, which is `hot-core` behind a command line and a
//! profile. It speaks to its parent over stdin and stdout, as `tooling/PROTOCOL.md` describes.

use std::process::ExitCode;

fn main() -> ExitCode {
    let arguments = std::env::args_os().skip(1);
    hot_core::run("svelte-hot", svelte_hot::profile(), arguments)
}
