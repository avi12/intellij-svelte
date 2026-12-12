use std::path::PathBuf;

use crate::code::slice::{fingerprint as cached, FingerprintCache};
use crate::config::{canonical, Config, Defines, Profile};
use crate::module_id::ModuleId;

fn fingerprint(config: &Config, inputs: &[PathBuf]) -> crate::error::Result<u64> {
    cached(&mut FingerprintCache::default(), config, inputs)
}

type Outcome = Result<(), Box<dyn std::error::Error>>;

const ENTRY: &str = "entry.ts";
const ENTRY_SOURCE: &str = "import { TITLE } from \"./words.ts\";
import { start } from \"./start.ts\";
export const action = { text: TITLE, run: () => start() };
";
const WORDS: &str = "export const TITLE = \"Ask\";\nexport const OTHER = \"unused\";\n";
const START: &str = "export function start() {\n  return 1;\n}\n";

fn project() -> Result<(tempfile::TempDir, Config), Box<dyn std::error::Error>> {
    let folder = tempfile::tempdir()?;
    for (name, source) in [
        (ENTRY, ENTRY_SOURCE),
        ("words.ts", WORDS),
        ("start.ts", START),
    ] {
        std::fs::write(folder.path().join(name), source)?;
    }
    let root = canonical(folder.path())?;
    let config = Config {
        entry: ModuleId::from_path(&root.join(ENTRY))?,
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
    Ok((folder, config))
}

/// Whether replacing `file`'s text changes the fingerprint.
fn changes(file: &str, source: &str) -> Result<bool, Box<dyn std::error::Error>> {
    let (folder, config) = project()?;
    let inputs = [PathBuf::from(ENTRY)];
    let before = fingerprint(&config, &inputs)?;
    std::fs::write(folder.path().join(file), source)?;
    Ok(fingerprint(&config, &inputs)? != before)
}

#[test]
fn a_value_an_export_takes_from_another_module_counts() -> Outcome {
    assert!(changes("words.ts", &WORDS.replace("Ask", "Explain"))?);
    Ok(())
}

#[test]
fn a_value_no_export_takes_does_not() -> Outcome {
    assert!(!changes(
        "words.ts",
        &WORDS.replace("unused", "still unused")
    )?);
    Ok(())
}

#[test]
fn what_a_handler_does_does_not() -> Outcome {
    assert!(!changes(
        "start.ts",
        &START.replace("return 1", "return 2")
    )?);
    assert!(!changes(
        ENTRY,
        &ENTRY_SOURCE.replace("start() }", "start() + 1 }")
    )?);
    Ok(())
}

#[test]
fn a_new_import_anywhere_counts() -> Outcome {
    let source = format!("import \"./words.ts\";\n{START}");
    assert!(changes("start.ts", &source)?);
    Ok(())
}

#[test]
fn a_function_called_while_loading_counts_in_full() -> Outcome {
    let (folder, config) = project()?;
    let words = "function title() {\n  return \"Ask\";\n}\nexport const TITLE = title();\n";
    std::fs::write(folder.path().join("words.ts"), words)?;
    let inputs = [PathBuf::from(ENTRY)];
    let before = fingerprint(&config, &inputs)?;
    std::fs::write(
        folder.path().join("words.ts"),
        words.replace("Ask", "Explain"),
    )?;
    assert_ne!(fingerprint(&config, &inputs)?, before);
    Ok(())
}

#[test]
fn what_a_component_does_when_drawn_does_not_but_its_module_script_does() -> Outcome {
    let component = "<script module>
export const title = \"Chat\";
</script>
        <script lang=\"ts\">
import { start } from \"./start.ts\";
start();
</script>
";
    let (folder, config) = project()?;
    let file = folder.path().join("chat.svelte");
    std::fs::write(&file, component)?;
    let inputs = [PathBuf::from("chat.svelte")];
    let before = fingerprint(&config, &inputs)?;
    std::fs::write(
        folder.path().join("start.ts"),
        START.replace("return 1", "return 2"),
    )?;
    assert_eq!(fingerprint(&config, &inputs)?, before);
    std::fs::write(&file, component.replace("Chat", "Answers"))?;
    assert_ne!(fingerprint(&config, &inputs)?, before);
    Ok(())
}

const GRAMMAR: &str = "import { defineGrammar, seq } from \"intellij-svelte/grammar\";
export const toy = defineGrammar({ rules: { file: ref => seq(\"set\", ref.name) } });
";
const GRAMMAR_ENTRY: &str = "import { toy } from \"./toy.ts\";
export const config = { grammar: toy };
";

#[test]
fn a_rule_of_a_grammar_counts_though_it_is_written_as_a_function() -> Outcome {
    let (folder, config) = project()?;
    std::fs::write(folder.path().join("toy.ts"), GRAMMAR)?;
    std::fs::write(folder.path().join(ENTRY), GRAMMAR_ENTRY)?;
    let inputs = [PathBuf::from(ENTRY)];
    let before = fingerprint(&config, &inputs)?;
    std::fs::write(folder.path().join("toy.ts"), GRAMMAR.replace("set", "let"))?;
    assert_ne!(fingerprint(&config, &inputs)?, before);
    Ok(())
}

/// One step of an edit sequence: a file written, or removed when it has no text.
type Step = (&'static str, Option<&'static str>);

const EDIT_SEQUENCE: [Step; 9] = [
    ("words.ts", Some("export const TITLE = \"Other\";\n")),
    ("start.ts", Some("export function start() {\n  return 2;\n}\n")),
    ("extra.ts", Some("export const EXTRA = 1;\n")),
    ("entry.ts", Some("import { TITLE } from \"./words.ts\";\nimport { EXTRA } from \"./extra.ts\";\nexport const action = { text: TITLE, extra: EXTRA };\n")),
    ("extra.ts", Some("import { TITLE } from \"./entry.ts\";\nexport const EXTRA = TITLE;\n")),
    ("renamed.ts", Some("export const EXTRA = 1;\n")),
    ("extra.ts", None),
    ("entry.ts", Some("import { EXTRA } from \"./renamed.ts\";\nexport const action = { extra: EXTRA };\n")),
    ("words.ts", None),
];

#[test]
fn the_cached_fingerprint_equals_the_full_one_after_every_edit() -> Outcome {
    let (folder, config) = project()?;
    let inputs = [PathBuf::from(ENTRY)];
    let mut cache = FingerprintCache::default();
    assert_eq!(
        cached(&mut cache, &config, &inputs)?,
        fingerprint(&config, &inputs)?
    );
    for (file, source) in EDIT_SEQUENCE {
        let path = folder.path().join(file);
        // What a watcher reports as a file appearing or going: the caller forgets where imports led
        let is_moved = path.exists() != source.is_some();
        if is_moved {
            cache.forget_resolutions();
        }
        match source {
            Some(text) => std::fs::write(path, text)?,
            None => std::fs::remove_file(path)?,
        }
        let full = fingerprint(&config, &inputs)?;
        assert_eq!(cached(&mut cache, &config, &inputs)?, full, "after {file}");
        // Asked twice, nothing is parsed again and the answer is the same
        assert_eq!(cached(&mut cache, &config, &inputs)?, full, "again {file}");
    }
    Ok(())
}

#[test]
fn the_cache_holds_only_the_modules_the_inputs_reach() -> Outcome {
    let (folder, config) = project()?;
    let inputs = [PathBuf::from(ENTRY)];
    let mut cache = FingerprintCache::default();
    cached(&mut cache, &config, &inputs)?;
    assert_eq!(cache.len(), 3);
    std::fs::write(
        folder.path().join(ENTRY),
        "export const action = { text: 1 };\n",
    )?;
    cached(&mut cache, &config, &inputs)?;
    assert_eq!(cache.len(), 1);
    Ok(())
}
