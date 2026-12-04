use std::collections::BTreeSet;

use crate::files::graph::{Boundary, ModuleGraph, Propagation};
use crate::module_id::ModuleId;

fn id(name: &str) -> ModuleId {
    serde_json::from_value(name.into()).unwrap()
}

fn ids(names: &[&str]) -> Vec<ModuleId> {
    names.iter().map(|name| id(name)).collect()
}

fn graph(edges: &[(&str, &[&str])], accepting: &[&str]) -> ModuleGraph {
    let mut graph = ModuleGraph::new(id("main"));
    for (importer, imports) in edges {
        let imports: BTreeSet<ModuleId> = ids(imports).into_iter().collect();
        graph.set_imports(&id(importer), &imports);
    }
    for name in accepting {
        graph.accept(&id(name), None);
    }
    graph
}

fn update(boundaries: &[&str], invalidated: &[&str]) -> Propagation {
    Propagation::Update {
        boundaries: ids(boundaries)
            .into_iter()
            .map(|id| Boundary {
                accepted_by: id.clone(),
                id,
            })
            .collect(),
        invalidated: ids(invalidated),
    }
}

fn restart(invalidated: &[&str]) -> Propagation {
    Propagation::Restart {
        invalidated: ids(invalidated),
    }
}

#[test]
fn a_self_accepting_module_is_its_own_boundary() {
    let graph = graph(&[("main", &["format"])], &["format"]);
    assert_eq!(
        graph.propagate(&ids(&["format"])),
        update(&["format"], &["format"])
    );
}

#[test]
fn a_change_climbs_to_every_nearest_boundary() {
    let edges: &[(&str, &[&str])] = &[
        ("main", &["a", "b"]),
        ("a", &["shared"]),
        ("b", &["shared"]),
    ];
    let graph = graph(edges, &["a", "b"]);
    assert_eq!(
        graph.propagate(&ids(&["shared"])),
        update(&["a", "b"], &["shared", "a", "b"])
    );
}

#[test]
fn one_path_reaching_the_entry_restarts() {
    let graph = graph(&[("main", &["a", "shared"]), ("a", &["shared"])], &["a"]);
    assert_eq!(
        graph.propagate(&ids(&["shared"])),
        restart(&["shared", "a", "main"])
    );
}

#[test]
fn cycles_end_and_still_find_the_entry() {
    let graph = graph(&[("main", &["a"]), ("a", &["b"]), ("b", &["a"])], &[]);
    assert_eq!(graph.propagate(&ids(&["b"])), restart(&["b", "a", "main"]));
}

#[test]
fn a_module_nothing_imports_any_more_is_only_dropped() {
    let mut graph = graph(&[("main", &["old"])], &["old"]);
    graph.set_imports(&id("main"), &BTreeSet::new());
    assert_eq!(graph.propagate(&ids(&["old"])), update(&[], &["old"]));
}

#[test]
fn invalidate_continues_to_the_importers() {
    let graph = graph(&[("main", &["a"]), ("a", &["b"])], &["a", "b"]);
    assert_eq!(graph.invalidate(&id("b")), update(&["a"], &["b", "a"]));
    assert_eq!(graph.invalidate(&id("a")), restart(&["a", "main"]));
    assert_eq!(graph.invalidate(&id("main")), restart(&["main"]));
}

#[test]
fn a_restart_drops_the_importers_above_other_boundaries_too() {
    let edges: &[(&str, &[&str])] = &[
        ("main", &["mid", "shared"]),
        ("mid", &["a"]),
        ("a", &["shared"]),
    ];
    let graph = graph(edges, &["a"]);
    assert_eq!(
        graph.propagate(&ids(&["shared"])),
        restart(&["shared", "a", "main", "mid"])
    );
}

#[test]
fn an_importer_can_take_the_updates_of_a_dependency() {
    let mut graph = graph(&[("main", &["action"]), ("action", &["shared"])], &[]);
    graph.accept(&id("main"), Some(id("action")));
    let boundary = Boundary {
        id: id("action"),
        accepted_by: id("main"),
    };
    assert_eq!(
        graph.propagate(&ids(&["shared"])),
        Propagation::Update {
            boundaries: vec![boundary],
            invalidated: ids(&["shared", "action"]),
        }
    );
}

#[test]
fn a_folder_finds_its_own_modules_only() {
    let graph = graph(&[("main", &["a/b", "a.ts", "a/c", "ab"])], &[]);
    let folder = id("a");
    let found: Vec<_> = graph.ids_within(&folder).cloned().collect();
    assert_eq!(found, ids(&["a/b", "a/c"]));
}
