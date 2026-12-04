//! The subset construction: the tokens' automaton as a table. A state that ends several tokens
//! ends the first declared one.

use std::collections::{BTreeSet, HashMap};

use crate::grammar::nfa::Nfa;
use crate::grammar::tables::Lexer;

/// The most states a lexer may have, far above any real language's.
const MOST_STATES: usize = 4096;
const NONE: i64 = -1;
const CODE_POINTS: u32 = 0x0011_0000;

fn closure(nfa: &Nfa, seeds: Vec<usize>) -> Vec<usize> {
    let mut seen = BTreeSet::new();
    let mut open = seeds;
    while let Some(state) = open.pop() {
        if seen.insert(state) {
            if let Some(found) = nfa.states.get(state) {
                open.extend_from_slice(&found.epsilon);
            }
        }
    }
    seen.into_iter().collect()
}

/// The token a set of states ends, and the set without what a lazy pattern that ended would still
/// read.
fn settle(nfa: &Nfa, set: Vec<usize>) -> (Option<usize>, Vec<usize>) {
    let ended: BTreeSet<usize> = set
        .iter()
        .filter_map(|state| nfa.states.get(*state))
        .filter(|state| state.is_accepting)
        .map(|state| state.pattern)
        .collect();
    let kept = set
        .into_iter()
        .filter(|index| {
            nfa.states.get(*index).is_some_and(|state| {
                let is_done =
                    ended.contains(&state.pattern) && nfa.lazy.get(state.pattern) == Some(&true);
                !is_done || state.is_accepting
            })
        })
        .collect();
    (ended.first().copied(), kept)
}

fn interval_starts(nfa: &Nfa) -> Vec<u32> {
    let mut starts = BTreeSet::from([0]);
    for (low, high, _) in nfa.states.iter().flat_map(|state| &state.edges) {
        starts.insert(*low);
        let after = high.saturating_add(1);
        let is_code_point = after < CODE_POINTS;
        if is_code_point {
            starts.insert(after);
        }
    }
    starts.into_iter().collect()
}

fn moves(nfa: &Nfa, set: &[usize], code_point: u32) -> Vec<usize> {
    set.iter()
        .filter_map(|state| nfa.states.get(*state))
        .flat_map(|state| &state.edges)
        .filter(|(low, high, _)| (*low..=*high).contains(&code_point))
        .map(|(_, _, to)| *to)
        .collect()
}

fn index_of(count: usize) -> i64 {
    i64::try_from(count).unwrap_or(NONE)
}

/// Builds the table of the automaton.
pub(super) fn build(nfa: &Nfa) -> Result<Lexer, String> {
    let starts = interval_starts(nfa);
    let (_, first) = settle(nfa, closure(nfa, nfa.starts.clone()));
    let mut ids = HashMap::from([(first.clone(), 0_usize)]);
    let mut sets = vec![first];
    let mut accepts = vec![NONE];
    let mut rows: Vec<Vec<i64>> = Vec::new();
    let mut next = 0;
    while let Some(set) = sets.get(next).cloned() {
        let mut row = Vec::with_capacity(starts.len());
        for start in &starts {
            let reached = moves(nfa, &set, *start);
            if reached.is_empty() {
                row.push(NONE);
                continue;
            }
            let (token, target) = settle(nfa, closure(nfa, reached));
            let known = ids.get(&target).copied();
            let id = known.unwrap_or(sets.len());
            if known.is_none() {
                let is_too_large = id >= MOST_STATES;
                if is_too_large {
                    return Err(format!(
                        "the tokens need more than {MOST_STATES} lexer states; bound the counted repetitions"
                    ));
                }
                ids.insert(target.clone(), id);
                sets.push(target);
                accepts.push(token.map_or(NONE, index_of));
            }
            row.push(index_of(id));
        }
        rows.push(row);
        next += 1;
    }
    Ok(compress(starts, &rows, accepts))
}

/// Intervals every state treats alike become one class.
fn compress(starts: Vec<u32>, rows: &[Vec<i64>], accepts: Vec<i64>) -> Lexer {
    let mut classes: HashMap<Vec<i64>, usize> = HashMap::new();
    let mut columns: Vec<Vec<i64>> = Vec::new();
    let interval_classes = (0..starts.len())
        .map(|interval| {
            let column: Vec<i64> = rows
                .iter()
                .map(|row| row.get(interval).copied().unwrap_or(NONE))
                .collect();
            *classes.entry(column.clone()).or_insert_with(|| {
                columns.push(column);
                columns.len() - 1
            })
        })
        .collect();
    let transitions = (0..rows.len())
        .flat_map(|state| {
            columns
                .iter()
                .map(move |column| column.get(state).copied().unwrap_or(NONE))
        })
        .collect();
    Lexer {
        interval_starts: starts,
        interval_classes,
        class_count: columns.len(),
        transitions,
        accepts,
    }
}
