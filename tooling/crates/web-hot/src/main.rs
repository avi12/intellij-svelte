//! The `web-hot` binary.

use std::process::ExitCode;

fn main() -> ExitCode {
    web_hot::run("web-hot", std::env::args_os().skip(1))
}
