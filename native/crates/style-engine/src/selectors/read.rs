//! Reads selectors: compounds and combinators, the pseudo-classes and pseudo-elements the tree can
//! answer, `&` and `:scope`, and Svelte's `:global`. What it cannot read is an error that names the
//! reason; what it can read and nothing here can match is a note.

mod attribute;
mod compound;
mod functional;

use std::sync::Arc;

use crate::javascript::number::js_trim;
use crate::selectors::namespaces::Namespaces;
use crate::selectors::pseudo::SimplePseudo;
use crate::selectors::selector::{Combinator, ComplexSelector, Compound, Group};
use crate::syntax::{closing, split_top};

type Read<T> = Result<T, String>;

const GLOBAL: &str = ":global";

/// What the selectors of a rule are read in.
#[derive(Debug, Clone, Default)]
pub(crate) struct SelectorContext {
    /// The class every element of the component carries, for a component's `<style>`.
    pub(crate) scope_class: Option<Arc<str>>,
    /// What `&` stands for: the selectors of the rule around this one.
    pub(crate) parents: Option<Arc<[ComplexSelector]>>,
    /// Inside `@scope`: a selector with neither `&` nor `:scope` hangs from the root.
    pub(crate) is_rooted: bool,
    /// Inside `:global { ... }`: no selector asks for the class of the component.
    pub(crate) is_global: bool,
    /// The `@namespace` rules.
    pub(crate) namespaces: Arc<Namespaces>,
}

/// Selectors read, and what is worth saying about them.
#[derive(Debug, Default)]
pub(crate) struct Selectors {
    /// Those that can match something.
    pub(crate) selectors: Vec<ComplexSelector>,
    /// Why one that is left out can never match.
    pub(crate) notes: Vec<String>,
}

struct SelectorReader<'c> {
    context: &'c SelectorContext,
    notes: Vec<String>,
    is_global: bool,
    /// Inside `:not()`, where what never matches is no loss.
    is_negating: bool,
    seen: Seen,
}

/// What says where the selector being read hangs.
#[derive(Clone, Copy, Default)]
struct Seen {
    /// `&`.
    is_nesting: bool,
    /// `:scope`.
    is_scope: bool,
}

// The combinator at the start of the text and what follows it.
fn combinator_at(text: &str) -> Option<(Combinator, &str)> {
    let combinator = match text.bytes().next()? {
        b'>' => Combinator::Child,
        b'+' => Combinator::NextSibling,
        b'~' => Combinator::SubsequentSibling,
        _ => return None,
    };
    Some((combinator, js_trim(text.get(1..)?)))
}

// `:where(:scope)`: the root of the `@scope` around the rule, without weight.
fn scope_root() -> Compound {
    let root = Compound {
        pseudos: vec![SimplePseudo::Scope],
        is_scoped: true,
        ..Compound::default()
    };
    Compound {
        groups: vec![Group {
            is_negated: false,
            is_weightless: true,
            selectors: Arc::new([ComplexSelector::new(vec![root], Vec::new())]),
            relations: None,
        }],
        is_scoped: true,
        ..Compound::default()
    }
}

/// [`scope_root`] as a selector of its own: what declarations right inside an `@scope` style.
pub(crate) fn scope_root_selector() -> ComplexSelector {
    ComplexSelector::new(vec![scope_root()], Vec::new())
}

impl<'c> SelectorReader<'c> {
    fn new(context: &'c SelectorContext) -> Self {
        Self {
            context,
            notes: Vec::new(),
            is_global: context.is_global,
            is_negating: false,
            seen: Seen::default(),
        }
    }

    // What `&` is as a compound of its own.
    fn nesting(&self) -> Compound {
        let Some(parents) = &self.context.parents else {
            return scope_root();
        };

        // `&` cannot stand for a part, as no element is one.
        let elements: Vec<ComplexSelector> = parents
            .iter()
            .filter(|parent| parent.pseudo_element.is_none())
            .cloned()
            .collect();
        Compound {
            is_scoped: elements.iter().all(ComplexSelector::is_scoped),
            groups: vec![Group {
                is_negated: false,
                is_weightless: false,
                selectors: elements.into(),
                relations: None,
            }],
            ..Compound::default()
        }
    }

    // Reads what the parentheses of a pseudo-class hold, which asks for no class of the component.
    fn inside<T>(&mut self, read: impl FnOnce(&mut Self) -> T) -> T {
        let was_global = std::mem::replace(&mut self.is_global, true);
        let found = read(self);
        self.is_global = was_global;
        found
    }

    fn list(&mut self, text: &str) -> Read<Vec<ComplexSelector>> {
        split_top(text, b',')
            .into_iter()
            .map(|part| self.complex(part))
            .collect()
    }

    // `:is()` and `:where()` leave out a selector they cannot read instead of failing.
    fn forgiving_list(&mut self, text: &str) -> Vec<ComplexSelector> {
        let mut selectors = Vec::new();
        for part in split_top(text, b',') {
            match self.complex(part) {
                Ok(selector) => selectors.push(selector),
                Err(error) => self.notes.push(format!("\"{part}\" is left out: {error}")),
            }
        }

        selectors
    }

    // `:has(> .a, .b .c)`: each selector of the list, with how it hangs from the element.
    fn relative_list(&mut self, text: &str) -> Read<(Vec<Combinator>, Vec<ComplexSelector>)> {
        let mut read = (Vec::new(), Vec::new());
        for part in split_top(text, b',') {
            let (relation, rest) = combinator_at(part).unwrap_or((Combinator::Descendant, part));
            read.0.push(relation);
            read.1.push(self.complex(rest)?);
        }

        Ok(read)
    }

    // One selector without commas, with no compound added in front of it.
    fn complex(&mut self, text: &str) -> Read<ComplexSelector> {
        let was_global = self.is_global;
        let (compounds, combinators) = self.compounds(js_trim(text))?;
        self.is_global = was_global;
        if compounds.is_empty() {
            return Err("an empty selector".to_owned());
        }

        Ok(ComplexSelector::new(compounds, combinators))
    }

    fn compounds(&mut self, source: &str) -> Read<(Vec<Compound>, Vec<Combinator>)> {
        let mut compounds: Vec<Compound> = Vec::new();
        let mut combinators = Vec::new();
        let mut rest = source;
        let mut joint = Combinator::Descendant;
        while !rest.is_empty() {
            let (read, after) = self.compound(rest)?;
            // A bare `:global` is no compound: what follows it is not the component's alone.
            if let Some((inner, joints)) = read {
                if !compounds.is_empty() {
                    combinators.push(joint);
                }

                compounds.extend(inner);
                combinators.extend(joints);
            }

            let trimmed = js_trim(after);
            if trimmed.is_empty() {
                break;
            }

            let has_part = compounds
                .last()
                .is_some_and(|last| last.pseudo_element.is_some());
            if has_part {
                return Err(format!(
                    "\"{source}\" goes on after a pseudo-element, which has nothing inside it"
                ));
            }

            (joint, rest) = combinator_at(trimmed).unwrap_or((Combinator::Descendant, trimmed));
            let is_cut_short = rest.is_empty() || combinator_at(rest).is_some();
            if is_cut_short {
                return Err(format!("\"{source}\" ends with a combinator"));
            }
        }

        Ok((compounds, combinators))
    }

    // One selector of a rule: relative to what is around it when it says so, or says nothing.
    fn of_rule(&mut self, text: &str) -> Read<ComplexSelector> {
        let leading = combinator_at(text);
        let has_around = self.context.parents.is_some() || self.context.is_rooted;
        let is_relative = leading.is_some();
        let is_lost = is_relative && !has_around;
        if is_lost {
            return Err(format!(
                "\"{text}\" starts with a combinator, which needs a rule or an @scope around it"
            ));
        }

        self.seen = Seen::default();
        let selector = self.complex(leading.map_or(text, |(_, rest)| rest))?;
        // Inside an `@scope`, `:scope` says where the selector hangs; inside a rule only `&` does.
        let is_in_rule = self.context.parents.is_some();
        let is_placed = self.seen.is_nesting || (self.seen.is_scope && !is_in_rule);
        let is_whole = !has_around || (is_placed && !is_relative);
        if is_whole {
            return Ok(selector);
        }

        let relation = leading.map_or(Combinator::Descendant, |(combinator, _)| combinator);
        let mut compounds = vec![self.nesting()];
        compounds.extend(selector.compounds);
        let mut combinators = vec![relation];
        combinators.extend(selector.combinators);
        Ok(ComplexSelector::new(compounds, combinators))
    }
}

/// Reads the selectors of a rule in what is around it; one that cannot be read fails the list, one
/// that can never match is left out with a note.
pub(crate) fn read_selectors(text: &str, context: &SelectorContext) -> Result<Selectors, String> {
    let mut reader = SelectorReader::new(context);
    let mut selectors = Vec::new();
    for part in split_top(text, b',') {
        let selector = reader.of_rule(part)?;
        if !selector.is_dead() {
            selectors.push(selector);
        }
    }

    Ok(Selectors {
        selectors,
        notes: reader.notes,
    })
}

/// The part of a prelude before a `:global` that ends it, `None` when it ends with anything else:
/// `.a :global { ... }` holds rules that reach every component inside `.a`.
pub(crate) fn before_global(prelude: &str) -> Option<&str> {
    let before = prelude.strip_suffix(GLOBAL)?;
    let is_apart = before.is_empty() || before.ends_with(|found: char| found.is_whitespace());
    let is_single = split_top(before, b',').len() == 1;
    let is_whole = is_apart && is_single;
    is_whole.then(|| js_trim(before))
}

/// Parses one selector without commas: `.row > button:not(.primary)`; the error says why it is not
/// supported.
pub fn parse_selector(text: &str) -> Result<ComplexSelector, String> {
    SelectorReader::new(&SelectorContext::default()).complex(text)
}

/// Parses a comma-separated list of selectors; one that is not supported fails the list.
pub fn parse_selector_list(text: &str) -> Result<Vec<ComplexSelector>, String> {
    SelectorReader::new(&SelectorContext::default()).list(text)
}

// What the parentheses that open at `open` hold, and the index after them.
fn argument_at(text: &str, open: usize) -> Read<(&str, usize)> {
    let close = closing(text, open)
        .ok_or_else(|| format!("\"{text}\" has a \"(\" that is never closed"))?;
    let inside = text.get(open + 1..close).unwrap_or_default();
    Ok((js_trim(inside), close + 1))
}
