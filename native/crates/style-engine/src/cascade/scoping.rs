//! `@scope`: which element is the root an element is styled from, and how far above it that is.

use std::sync::Arc;

use crate::model::tree::Tree;
use crate::selectors::{matches_within, ComplexSelector};
use crate::stylesheet::ScopeBounds;

/// How far the root of a rule with no `@scope` around it is: further than any other.
pub(crate) const UNSCOPED: usize = usize::MAX;

fn is_any(selectors: &[ComplexSelector], tree: &Tree, id: u32, scope: Option<u32>) -> bool {
    selectors
        .iter()
        .any(|selector| matches_within(selector, tree, id, scope))
}

// Whether a limit is at the element or between it and the root, the root itself left out.
fn is_beyond_limit(scope: &ScopeBounds, tree: &Tree, id: u32, root: u32) -> bool {
    let mut current = (!scope.limits.is_empty()).then_some(id);
    while let Some(found) = current.filter(|found| *found != root) {
        if is_any(&scope.limits, tree, found, Some(root)) {
            return true;
        }

        current = tree.parent(found);
    }

    false
}

/// The nearest root, with how many steps above the element it is, for which `is_picked` says yes;
/// a nested `@scope` counts only roots that are themselves in the scope around it.
pub(crate) fn nearest_root(
    scopes: &[Arc<ScopeBounds>],
    tree: &Tree,
    id: u32,
    is_picked: &dyn Fn(Option<u32>) -> bool,
) -> Option<usize> {
    let Some((scope, outer)) = scopes.split_last() else {
        return is_picked(None).then_some(UNSCOPED);
    };

    let mut current = Some(id);
    let mut hops = 0;
    while let Some(root) = current {
        let is_root = nearest_root(outer, tree, root, &|around| {
            is_any(&scope.roots, tree, root, around)
        })
        .is_some();
        let is_found = is_root && !is_beyond_limit(scope, tree, id, root) && is_picked(Some(root));
        if is_found {
            return Some(hops);
        }

        current = tree.parent(root);
        hops += 1;
    }

    None
}
