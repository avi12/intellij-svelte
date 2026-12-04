//! The tokens as one nondeterministic automaton over code points (Thompson's construction).

use regex_syntax::hir::{Class, Hir, HirKind, Repetition};

/// The most copies a counted repetition such as `{2,40}` expands to.
const MOST_COPIES: u32 = 255;

#[derive(Debug, Default)]
pub(super) struct State {
    pub(super) epsilon: Vec<usize>,
    /// Inclusive code point ranges and the state each leads to.
    pub(super) edges: Vec<(u32, u32, usize)>,
    /// The pattern the state belongs to.
    pub(super) pattern: usize,
    pub(super) is_accepting: bool,
}

#[derive(Debug, Default)]
pub(super) struct Nfa {
    pub(super) states: Vec<State>,
    pub(super) starts: Vec<usize>,
    /// Patterns with a lazy quantifier, which end at their first possible end.
    pub(super) lazy: Vec<bool>,
}

impl Nfa {
    fn state(&mut self) -> usize {
        let pattern = self.starts.len().saturating_sub(1);
        self.states.push(State {
            pattern,
            ..State::default()
        });
        self.states.len() - 1
    }

    fn epsilon(&mut self, from: usize, to: usize) {
        if let Some(state) = self.states.get_mut(from) {
            state.epsilon.push(to);
        }
    }

    fn edge(&mut self, from: usize, low: u32, high: u32, to: usize) {
        if let Some(state) = self.states.get_mut(from) {
            state.edges.push((low, high, to));
        }
    }

    /// Adds the next pattern; its index is the number of patterns added before it.
    pub(super) fn add(&mut self, hir: &Hir) -> Result<(), String> {
        self.starts.push(self.states.len());
        self.lazy.push(false);
        let start = self.state();
        let end = self.build(hir, start)?;
        if let Some(state) = self.states.get_mut(end) {
            state.is_accepting = true;
        }
        Ok(())
    }

    /// Builds `hir` onward from `from` and returns the state it ends in.
    fn build(&mut self, hir: &Hir, from: usize) -> Result<usize, String> {
        match hir.kind() {
            HirKind::Empty => Ok(from),
            HirKind::Literal(literal) => {
                let text = std::str::from_utf8(&literal.0)
                    .map_err(|_| "a token matches characters, not bytes".to_owned())?;
                Ok(self.text(text, from))
            }
            HirKind::Class(class) => Ok(self.class(class, from)),
            HirKind::Look(_) => Err(
                "anchors and word boundaries (^, $, \\b) are not part of a token; the longest match wins instead"
                    .to_owned(),
            ),
            HirKind::Capture(capture) => self.build(&capture.sub, from),
            HirKind::Concat(parts) => parts
                .iter()
                .try_fold(from, |end, part| self.build(part, end)),
            HirKind::Alternation(branches) => {
                let end = self.state();
                for branch in branches {
                    let start = self.state();
                    self.epsilon(from, start);
                    let last = self.build(branch, start)?;
                    self.epsilon(last, end);
                }
                Ok(end)
            }
            HirKind::Repetition(repetition) => self.repetition(repetition, from),
        }
    }

    fn text(&mut self, text: &str, from: usize) -> usize {
        text.chars().fold(from, |end, character| {
            let next = self.state();
            self.edge(end, u32::from(character), u32::from(character), next);
            next
        })
    }

    fn class(&mut self, class: &Class, from: usize) -> usize {
        let end = self.state();
        match class {
            Class::Unicode(unicode) => {
                for range in unicode.ranges() {
                    self.edge(from, u32::from(range.start()), u32::from(range.end()), end);
                }
            }
            Class::Bytes(bytes) => {
                for range in bytes.ranges() {
                    self.edge(from, u32::from(range.start()), u32::from(range.end()), end);
                }
            }
        }
        end
    }

    fn repetition(&mut self, repetition: &Repetition, from: usize) -> Result<usize, String> {
        let copies = repetition.max.unwrap_or(repetition.min);
        let is_too_many = copies > MOST_COPIES || repetition.min > MOST_COPIES;
        if is_too_many {
            return Err(format!(
                "a token repeats a part at most {MOST_COPIES} times"
            ));
        }
        if !repetition.greedy {
            if let Some(lazy) = self.lazy.last_mut() {
                *lazy = true;
            }
        }
        let mut end = from;
        for _ in 0..repetition.min {
            end = self.build(&repetition.sub, end)?;
        }
        let exit = self.state();
        if repetition.max.is_none() {
            let entry = self.state();
            self.epsilon(end, entry);
            let last = self.build(&repetition.sub, entry)?;
            self.epsilon(last, entry);
            self.epsilon(entry, exit);
            return Ok(exit);
        }
        for _ in repetition.min..copies {
            self.epsilon(end, exit);
            end = self.build(&repetition.sub, end)?;
        }
        self.epsilon(end, exit);
        Ok(exit)
    }
}
