//! Styles what was invalidated: subtrees are computed in parallel, then recorded in tree order.

use rayon::prelude::*;

use crate::cascade::{compute_style, Computation, ComputedStyle, Input};
use crate::engine::numbering::{is_counting, written_out, Numbering};
use crate::engine::{Engine, FlushResult};
use crate::environment::{Environment, UNKNOWN_SIZE};
use crate::javascript::object::JsObject;

const EMPTY_STYLE: &str = "{}";

// Handing work to the pool and waking it costs about as much as styling this many elements, so
// fewer siblings are styled one after the other.
const PARALLEL_SIBLINGS: usize = 64;
// The fewest siblings one job takes, so a long list is not handed over one row at a time.
const SIBLINGS_PER_JOB: usize = 16;

struct Resolved {
    id: u32,
    computation: Computation,
    children: Vec<Resolved>,
}

impl Engine {
    fn environment_of(&self, id: u32) -> Environment {
        let size = self.sizes.get(&self.tree.top_of(id));
        let mut environment = self.environment.clone();
        environment.width = size.map_or(UNKNOWN_SIZE, |found| found.width);
        environment.height = size.map_or(UNKNOWN_SIZE, |found| found.height);
        environment
    }

    fn compute(
        &self,
        id: u32,
        parent: Option<&ComputedStyle>,
        environment: &Environment,
    ) -> Computation {
        compute_style(Input {
            tree: &self.tree,
            id,
            container_id: id,
            parent,
            before: self.computed.get(&id),
            rules: &self.sheets.rules,
            environment,
            sizes: &self.sizes,
        })
    }

    // Siblings depend only on their parent, so many of them are computed side by side.
    fn resolve_subtree(
        &self,
        id: u32,
        parent: Option<&ComputedStyle>,
        environment: &Environment,
    ) -> Resolved {
        let computation = self.compute(id, parent, environment);
        let resolve = |child: &u32| {
            self.tree
                .contains(*child)
                .then(|| self.resolve_subtree(*child, Some(&computation.style), environment))
        };
        let siblings = self.tree.children(id);
        let is_worth_splitting = siblings.len() >= PARALLEL_SIBLINGS;
        let children = if is_worth_splitting {
            siblings
                .par_iter()
                .with_min_len(SIBLINGS_PER_JOB)
                .filter_map(resolve)
                .collect()
        } else {
            siblings.iter().filter_map(resolve).collect()
        };
        Resolved {
            id,
            computation,
            children,
        }
    }

    fn report(&mut self, computation: &Computation, out: &mut FlushResult) {
        let unanswered = computation.unanswered.iter().map(|name| {
            format!(
                "the IDE cannot answer the media feature \"{name}\" on this platform; a query on it matches nothing"
            )
        });
        for message in unanswered.chain(computation.problems.iter().cloned()) {
            if self.reported.insert(message.clone()) {
                out.problems.push(message);
            }
        }
    }

    // The style an element's parent resolved to; ancestors not resolved yet are resolved first.
    fn ensure(&mut self, id: u32, out: &mut FlushResult) -> ComputedStyle {
        if let Some(found) = self.computed.get(&id) {
            return found.clone();
        }

        let parent = self.tree.parent(id).map(|above| self.ensure(above, out));
        let environment = self.environment_of(id);
        let computation = self.compute(id, parent.as_ref(), &environment);
        self.report(&computation, out);
        self.computed.insert(id, computation.style.clone());
        computation.style
    }

    fn record(&mut self, resolved: Resolved, should_want_states: bool, out: &mut FlushResult) {
        let Resolved {
            id,
            computation,
            children,
        } = resolved;
        let is_new = self.known.insert(id);
        let should_watch = should_want_states && self.watched.insert(id);
        if should_watch {
            out.states_wanted.push(id);
        }

        self.report(&computation, out);
        let style = computation.style;
        let is_scroll_asked = style
            .containers
            .first()
            .is_some_and(|first| first.id == id && first.is_scroll_state);
        let is_newly_asked = is_scroll_asked && self.watched.insert(id);
        if is_newly_asked {
            out.states_wanted.push(id);
        }

        let is_own_container = style
            .containers
            .first()
            .is_some_and(|first| first.id == id && first.is_sized());
        let is_new_container = is_own_container && self.containers.insert(id);
        if is_new_container {
            out.containers.push(id);
        }

        self.is_counting |= is_counting(&style);
        if self.is_counting {
            self.recounted.insert(self.tree.top_of(id));
        } else {
            self.send(id, &style.sent(), out);
        }

        let is_new_root = is_new && self.tree.parent(id).is_none();
        if is_new_root {
            out.roots.push(id);
        }

        self.computed.insert(id, style);
        for child in children {
            self.record(child, should_want_states, out);
        }
    }

    fn send(&mut self, id: u32, wire: &JsObject, out: &mut FlushResult) {
        let json = wire.to_json();
        let before = self.sent.get(&id).map_or(EMPTY_STYLE, String::as_str);
        let has_changed = before != json;
        if !has_changed {
            return;
        }

        out.styles.retain(|(sent, _)| *sent != id);
        out.styles
            .push((id, (!wire.is_empty()).then(|| json.clone())));
        self.sent.insert(id, json);
    }

    // Counts a tree again, and sends every element whose generated text is another one now.
    fn recount(&mut self, top: u32, out: &mut FlushResult) {
        let styles = self.sheets.rules.counter_styles();
        let generated = Numbering::new(&self.tree, &self.computed, styles).number(top);
        let mut below = vec![top];
        while let Some(id) = below.pop() {
            below.extend(self.tree.children(id).iter().rev());
            let shown = self
                .computed
                .get(&id)
                .map(|style| written_out(style, generated.get(&id)));
            if let Some(shown) = shown {
                let sent = self
                    .computed
                    .get(&id)
                    .map(|style| style.zoomed(&shown).into_owned())
                    .unwrap_or(shown);
                self.send(id, &sent, out);
            }
        }
    }

    /// Styles every invalidated element that is in a surface, and says what changed.
    pub fn flush(&mut self) -> FlushResult {
        let dirty = std::mem::take(&mut self.dirty);
        let pending: Vec<u32> = dirty
            .iter()
            .copied()
            .filter(|id| !self.has_dirty_ancestor(*id, &dirty))
            .collect();
        let should_want_states = self.sheets.rules.uses_host_states();
        let mut out = FlushResult::default();
        for id in pending {
            let is_shown = self.is_in_surface(id);
            if !is_shown {
                continue;
            }

            let parent = self
                .tree
                .parent(id)
                .map(|above| self.ensure(above, &mut out));
            let environment = self.environment_of(id);
            let resolved = self.resolve_subtree(id, parent.as_ref(), &environment);
            self.record(resolved, should_want_states, &mut out);
        }

        for top in std::mem::take(&mut self.recounted) {
            self.recount(top, &mut out);
        }

        out
    }
}
