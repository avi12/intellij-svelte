//! `codegen <wire|sniff|theme|manifest|extensions|icons|bridge> [--check] [--ide <IDE>]... [--root <repository>]`

mod args;

use std::process::ExitCode;

use codegen::Generator;

use crate::args::Args;

fn run() -> Result<(), Box<dyn std::error::Error>> {
    let Args {
        generator,
        mode,
        root,
        ides,
    } = Args::parse(std::env::args_os().skip(1))?;
    // A generator of one IDE reads the last one named
    let ide = ides.last().map(String::as_str);
    match generator {
        Generator::Wire => codegen::generate_wire(&root, mode)?,
        Generator::Sniff => codegen::generate_sniff(&root, mode)?,
        Generator::Theme => {
            codegen::generate_theme(&root, ide.map(std::path::Path::new), mode)?;
        }
        Generator::Manifest => codegen::generate_manifest(&root, &ides, mode)?,
        Generator::Extensions => codegen::generate_extensions(&root, &ides, mode)?,
        Generator::Icons => codegen::generate_icons(&root, ide, mode)?,
        Generator::Bridge => codegen::generate_bridge(&root, ide, mode)?,
    }
    Ok(())
}

fn main() -> ExitCode {
    let Err(error) = run() else {
        return ExitCode::SUCCESS;
    };
    #[expect(
        clippy::print_stderr,
        reason = "a command line tool reports its failure there"
    )]
    {
        eprintln!("{error}");
    }
    ExitCode::FAILURE
}
