use std::path::PathBuf;

use crate::code::slice::{fingerprint, FingerprintCache};
use crate::config::{canonical, Config, Defines, Profile};
use crate::module_id::ModuleId;

type Outcome = Result<(), Box<dyn std::error::Error>>;

const EDITS: usize = 60;

#[test]
fn what_the_cache_keeps_does_not_grow_with_the_number_of_edits() -> Outcome {
    let folder = tempfile::tempdir()?;
    std::fs::write(
        folder.path().join("entry.ts"),
        "import { TITLE } from \"./words.ts\";\nexport const action = { text: TITLE };\n",
    )?;
    let root = canonical(folder.path())?;
    let config = Config {
        entry: ModuleId::from_path(&root.join("entry.ts"))?,
        root,
        framework: None,
        hold: None,
        watched: Vec::new(),
        ignored: Vec::new(),
        aliases: Vec::new(),
        defines: Defines::default(),
        modules: Vec::new(),
        is_adopting: false,
        module_format: crate::config::ModuleFormat::Esm,
        profile: Profile {
            conditions: vec!["import".to_owned()],
            main_fields: vec!["main".to_owned()],
            alias_fields: Vec::new(),
            kept: Vec::new(),
            compiled_suffixes: Vec::new(),
            env_prefix: String::new(),
            mode: "development".to_owned(),
            is_serving_dependencies: false,
        },
    };
    let inputs = [PathBuf::from("entry.ts")];
    let mut cache = FingerprintCache::default();
    let mut seen = std::collections::HashSet::new();
    let mut held = None;
    for i_edit in 0..EDITS {
        let source = format!(
            "export const TITLE = \"{i_edit}\";\nexport const FILLER = \"{}\";\n",
            "x".repeat(i_edit * 100)
        );
        std::fs::write(folder.path().join("words.ts"), source)?;
        assert!(
            seen.insert(fingerprint(&mut cache, &config, &inputs)?),
            "edit {i_edit}"
        );
        // The text of every edit is gone: only the exports asked of the module that holds it stay
        let now = (cache.len(), cache.asked());
        assert_eq!(*held.get_or_insert(now), now, "after edit {i_edit}");
    }
    Ok(())
}
