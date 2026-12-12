use std::path::Path;

use hot_core::FingerprintCache;

use crate::host::changes::{fingerprint, Edits};
use crate::report;
use crate::session::batch::*;

fn noted(file: &str) -> Batch {
    let example = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/report.json");
    let report = report::read(&example).unwrap();
    let trees = Trees::from_report(&report);
    let mut batch = Batch::default();
    batch.note(
        &trees,
        &mut Edits::new(fingerprint(
            &mut FingerprintCache::default(),
            &report.sources,
        )),
        &report.sources.entrypoints_directory,
        (Path::new(file), Change::Edited),
    );
    batch
}

#[test]
fn an_edit_of_what_an_addon_is_made_from_prepares_again() {
    for file in [
        "C:/framework/tooling/crates/theme-engine/src/lib.rs",
        "C:/framework/tooling/crates/toolchain/data/extension-points.json",
        "C:/framework/src/theme/types.ts",
    ] {
        assert!(noted(file).is_generator_edited, "{file}");
    }
}

#[test]
fn what_cargo_and_ci_write_prepares_nothing() {
    for file in [
        "C:/framework/target/release/toolchain_addon.dll",
        "C:/framework/native/prebuilt/toolchain-addon.linux-x64.node",
    ] {
        assert!(!noted(file).is_generator_edited, "{file}");
    }
}
