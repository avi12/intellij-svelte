//! Timing of the host-message parse path: the owned `FromHost` against a borrowed (`Cow`) prototype
//! that must still end in owned data, because the session keeps ids and code. Run with
//! `cargo test -p hot-core --release --test parse_timing -- --ignored --nocapture`.

use std::borrow::Cow;
use std::fmt::Write as _;
use std::hint::black_box;
use std::time::Instant;

use hot_core::protocol::FromHost;
use serde::Deserialize;

const ROUNDS: u32 = 20;

#[derive(Deserialize)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
enum Borrowed<'a> {
    Adopt {
        #[serde(borrow)]
        modules: Vec<BorrowedModule<'a>>,
    },
    Fetch {
        request_id: u64,
        #[serde(borrow)]
        id: Cow<'a, str>,
    },
    Compiled {
        request_id: u64,
        #[serde(borrow)]
        code: Cow<'a, str>,
        #[serde(borrow, default)]
        inputs: Vec<Cow<'a, str>>,
    },
    Accepts {
        #[serde(borrow)]
        id: Cow<'a, str>,
        #[serde(borrow)]
        dependency: Option<Cow<'a, str>>,
    },
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct BorrowedModule<'a> {
    #[serde(borrow)]
    id: Cow<'a, str>,
    #[serde(borrow)]
    code: Cow<'a, str>,
    is_self_accepting: bool,
    #[serde(borrow)]
    accepted_dependencies: Vec<Cow<'a, str>>,
}

/// What the session keeps: owned text, so a borrowed parse pays this copy.
fn own(message: Borrowed<'_>) -> usize {
    match message {
        Borrowed::Adopt { modules } => modules
            .into_iter()
            .map(|module| {
                let id = module.id.into_owned();
                let code = module.code.into_owned();
                let deps: Vec<String> = module
                    .accepted_dependencies
                    .into_iter()
                    .map(Cow::into_owned)
                    .collect();
                id.len() + code.len() + deps.len() + usize::from(module.is_self_accepting)
            })
            .sum(),
        Borrowed::Fetch { request_id, id } => {
            id.into_owned().len() + usize::try_from(request_id).unwrap_or(0)
        }
        Borrowed::Compiled {
            request_id,
            code,
            inputs,
        } => {
            let ids: Vec<String> = inputs.into_iter().map(Cow::into_owned).collect();
            code.into_owned().len() + ids.len() + usize::try_from(request_id).unwrap_or(0)
        }
        Borrowed::Accepts { id, dependency } => {
            id.into_owned().len() + dependency.map_or(0, |text| text.into_owned().len())
        }
    }
}

const COMPILED_LINES: usize = 400;
const MODULE_LINES: usize = 40;
const MODULE_COUNT: usize = 300;
const TARGET_BYTES: usize = 50_000_000;
const MIN_ITERATIONS: usize = 50;

fn script(lines: usize) -> String {
    let mut code = String::new();
    for i_line in 0..lines {
        let _ = writeln!(
            code,
            "export const value{i_line} = (a, b) => \"text {i_line}\" + a * b; // note"
        );
    }
    code
}

fn json_string(text: &str) -> String {
    serde_json::to_string(text).unwrap_or_default()
}

fn corpus() -> Vec<(&'static str, Vec<String>)> {
    let small = vec![
        r#"{"type":"fetch","requestId":7,"id":"C:/repo/src/app/main.ts"}"#.to_owned(),
        r#"{"type":"accepts","id":"C:/repo/src/app/main.ts","dependency":"C:/repo/src/app/format.ts"}"#.to_owned(),
    ];
    let code = script(COMPILED_LINES);
    let compiled = vec![format!(
        r#"{{"type":"compiled","requestId":3,"code":{},"inputs":["C:/repo/a.css","C:/repo/b.css"]}}"#,
        json_string(&code)
    )];
    let mut modules = String::new();
    for i_module in 0..MODULE_COUNT {
        let is_first = i_module == 0;
        if !is_first {
            modules.push(',');
        }
        let _ = write!(
            modules,
            r#"{{"id":"C:/repo/src/m{i_module}.ts","code":{},"isSelfAccepting":false,"acceptedDependencies":["C:/repo/src/x.ts"]}}"#,
            json_string(&script(MODULE_LINES))
        );
    }
    let adopt = vec![format!(r#"{{"type":"adopt","modules":[{modules}]}}"#)];
    vec![
        ("small (fetch, accepts)", small),
        ("compiled 400 lines", compiled),
        ("adopt 300 modules", adopt),
    ]
}

#[test]
#[ignore = "timing, run by hand"]
fn owned_against_borrowed_parse() {
    for (name, lines) in corpus() {
        let bytes: usize = lines.iter().map(String::len).sum();
        let iterations = (TARGET_BYTES / bytes.max(1)).max(MIN_ITERATIONS);
        let owned = best_of(
            || {
                for line in &lines {
                    black_box(serde_json::from_str::<FromHost>(black_box(line)).is_ok());
                }
            },
            iterations,
        );
        let borrowed = best_of(
            || {
                for line in &lines {
                    if let Ok(message) = serde_json::from_str::<Borrowed>(black_box(line)) {
                        black_box(own(message));
                    }
                }
            },
            iterations,
        );
        let zero_copy = best_of(
            || {
                for line in &lines {
                    black_box(serde_json::from_str::<Borrowed>(black_box(line)).is_ok());
                }
            },
            iterations,
        );
        println!("{name}: {bytes} B  owned {owned} ns  borrowed+own {borrowed} ns  borrowed only {zero_copy} ns  (per pass, best of {ROUNDS})");
    }
}

fn best_of(mut pass: impl FnMut(), iterations: usize) -> u128 {
    (0..ROUNDS)
        .map(|_| {
            let start = Instant::now();
            for _ in 0..iterations {
                pass();
            }
            start.elapsed().as_nanos() / u128::try_from(iterations).unwrap_or(1)
        })
        .min()
        .unwrap_or(0)
}
