//! Replays edits of a host through the planner on class files a real Kotlin compiler wrote, and
//! asks that each applies live. It is slow (it starts the compiler), so it runs on request:
//! `bun run verify:hotswap`, which is `cargo test -p host-hot corpus -- --ignored`.

mod cases;
mod java;
mod kotlinc;
mod matrix;

use crate::jvm::classes::corpus::cases::{Case, Outcome, CASES};
use crate::jvm::classes::corpus::java::JAVA;
use crate::jvm::classes::corpus::kotlinc::Kotlinc;
use crate::jvm::classes::corpus::matrix::MATRIX;
use crate::jvm::classes::fields::rewrite;
use crate::jvm::classes::hold::{split, split_refusing};
use crate::jvm::classes::jar::Entries;

/// What the planner says of one case, as a failure when it is not what the case wants.
fn replay(kotlinc: &Kotlinc, case: &Case) -> Result<(), String> {
    let platform = match case.platform {
        [] => Entries::new(),
        sources => kotlinc.compile(sources, &Entries::new())?,
    };
    let before = kotlinc.compile(case.before, &platform)?;
    let after = kotlinc.compile(case.after, &platform)?;
    // The jar the JVM runs is the first build as the development rewrite hands it over
    let running = rewrite(&before, &Entries::new()).entries;
    let found = split(&running, &after, true);
    match case.outcome {
        Outcome::Live if found.held.is_empty() => Ok(()),
        Outcome::Noted(text) if found.held.is_empty() => {
            let is_said = found.notes.iter().any(|note| note.contains(text));
            is_said.then_some(()).ok_or(format!(
                "expected a note saying {text:?}, got {:#?}",
                found.notes
            ))
        }
        Outcome::Replayed if found.held.is_empty() => {
            let unset: Vec<&String> = found
                .notes
                .iter()
                .filter(|note| note.contains("null or zero"))
                .collect();
            unset
                .is_empty()
                .then_some(())
                .ok_or(format!("living objects lack a first value: {unset:#?}"))
        }
        Outcome::Live | Outcome::Noted(_) | Outcome::Replayed => {
            Err(format!("held for a restart: {:#?}", found.held))
        }
    }
}

#[test]
#[ignore = "starts the Kotlin compiler for every case: bun run verify:hotswap"]
fn every_edit_of_the_corpus_applies_live_or_says_why_not() {
    let kotlinc = Kotlinc::find().unwrap();
    let width = std::thread::available_parallelism().map_or(2, usize::from);
    let mut failures = Vec::new();
    let all: Vec<&Case> = CASES.iter().chain(MATRIX).chain(JAVA).collect();
    for chunk in all.chunks(width) {
        std::thread::scope(|scope| {
            let runs: Vec<_> = chunk
                .iter()
                .map(|case| scope.spawn(|| (case.name, replay(&kotlinc, case))))
                .collect();
            for run in runs {
                if let (name, Err(why)) = run.join().unwrap() {
                    failures.push(format!("{name}: {why}"));
                }
            }
        });
    }
    assert!(failures.is_empty(), "\n{}", failures.join("\n\n"));
}

#[test]
#[ignore = "starts the Kotlin compiler: bun run verify:hotswap"]
fn a_class_the_jvm_refused_to_define_waits_with_its_users_and_the_rest_swaps() {
    let kotlinc = Kotlinc::find().unwrap();
    let before = [("a.kt", "class Plain { fun f() = 1 }")];
    let after = [(
        "a.kt",
        "open class Base
class Search : Base()
class User { fun make() = Search() }
class Plain { fun f() = 2 }",
    )];
    let running = rewrite(
        &kotlinc.compile(&before, &Entries::new()).unwrap(),
        &Entries::new(),
    )
    .entries;
    let built = kotlinc.compile(&after, &Entries::new()).unwrap();
    let refused = std::collections::BTreeSet::from(["Search".to_owned()]);
    let found = split_refusing(&running, &built, true, &refused);
    let held: Vec<&str> = found.held.keys().map(String::as_str).collect();
    assert!(held.contains(&"Search"), "{held:?}");
    assert!(held.contains(&"User"), "{held:?}");
    assert!(
        !held.contains(&"Plain") && !held.contains(&"Base"),
        "{held:?}"
    );
}
