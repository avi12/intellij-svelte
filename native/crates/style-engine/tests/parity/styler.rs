//! Scripted trees through the engine.

use crate::support::check;
use crate::support::fixture;
use crate::support::id_of;
use crate::support::ids;
use crate::support::report;
use crate::support::size;
use crate::support::text;
use serde_json::json;
use style_engine::cascade;
use style_engine::engine::Engine;
use style_engine::engine::Operation;
use style_engine::engine::Source;
use style_engine::selectors::parts::HostState;

#[test]
fn styler_scenarios() {
    let scenarios = fixture("styler");
    let mut failures = Vec::new();
    for scenario in &scenarios {
        let mut engine = Engine::new();
        for step in scenario["steps"].as_array().unwrap() {
            match text(step, "kind") {
                "stylesheet" => engine.set_stylesheets(&[Source {
                    file: text(step, "file"),
                    css: text(step, "css"),
                    scope: step["scope"].as_str(),
                }]),
                "ops" => {
                    let ops: Vec<Operation> = serde_json::from_value(step["ops"].clone()).unwrap();
                    engine.apply(ops);
                }
                "dark" => engine.set_dark(step["isDark"].as_bool().unwrap()),
                "resize" => engine.resize(
                    id_of(&step["id"]),
                    cascade::BoxSize {
                        width: size(&step["width"]),
                        height: size(&step["height"]),
                    },
                ),
                "states" => {
                    let states: Vec<HostState> =
                        serde_json::from_value(step["states"].clone()).unwrap();
                    engine.set_states(id_of(&step["id"]), &states);
                }
                "flush" => {
                    let result = engine.flush();
                    let expected = &step["expected"];
                    let name = text(scenario, "name");
                    check(
                        &mut failures,
                        name,
                        &json!(result.styles),
                        &expected["styles"],
                    );
                    check(
                        &mut failures,
                        name,
                        &json!(result.states_wanted),
                        &expected["statesWanted"],
                    );
                    check(
                        &mut failures,
                        name,
                        &json!(result.problems),
                        &expected["problems"],
                    );
                    let mut sizes_wanted = [result.roots, result.containers].concat();
                    sizes_wanted.sort_unstable();
                    let mut wanted = ids(&expected["sizesWanted"]);
                    wanted.sort_unstable();
                    check(&mut failures, name, &json!(sizes_wanted), &json!(wanted));
                }
                other => failures.push(format!("unknown step {other}")),
            }
        }
    }

    report(&failures, scenarios.len());
}
