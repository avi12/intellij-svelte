//! A selector parsed: its compounds from the left, the combinators between them, and the weight
//! the cascade ranks it by.

use std::collections::HashSet;
use std::sync::Arc;

use crate::selectors::nth::Nth;
use crate::selectors::parts::Part;
use crate::selectors::pseudo::SimplePseudo;

const ID_WEIGHT: u64 = 10_000;
const CLASS_WEIGHT: u64 = 100;

/// How a compound hangs from the one before it.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Combinator {
    /// ` `: anywhere below it.
    Descendant,
    /// `>`: right below it.
    Child,
    /// `+`: the element right before it, under the same parent.
    NextSibling,
    /// `~`: any element before it, under the same parent.
    SubsequentSibling,
}

impl Combinator {
    /// Whether the compound it joins is a sibling, not an ancestor.
    pub fn is_sibling(self) -> bool {
        matches!(self, Self::NextSibling | Self::SubsequentSibling)
    }
}

/// One `[name]`, `[name=value]` or `[name^=value]` test.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AttributeTest {
    /// The attribute.
    pub name: String,
    /// `=`, `~=`, `|=`, `^=`, `$=` or `*=`; `None` for presence.
    pub operator: Option<String>,
    /// The value it is compared with.
    pub expected: String,
    /// `[name="value" i]`: `a` and `A` are the same.
    pub is_any_case: bool,
}

/// `:is()`, `:where()`, `:not()`, `:has()` or `&`: selector lists the element must match, or must
/// not.
#[derive(Debug, Clone)]
pub struct Group {
    /// `:not()`.
    pub is_negated: bool,
    /// `:where()`.
    pub is_weightless: bool,
    /// The selectors of the list.
    pub selectors: Arc<[ComplexSelector]>,
    /// `:has()` only: how each selector hangs from the element.
    pub relations: Option<Vec<Combinator>>,
}

/// The simple selectors between two combinators.
#[derive(Debug, Clone, Default)]
pub struct Compound {
    /// The tag, lower case; `None` for `*` or none.
    pub tag: Option<String>,
    /// The `#id`s.
    pub ids: Vec<String>,
    /// The `.class`es.
    pub classes: Vec<String>,
    /// The simple pseudo-classes.
    pub pseudos: Vec<SimplePseudo>,
    /// The `:nth-*()` pseudo-classes.
    pub nths: Vec<Nth>,
    /// The ranges of each `:lang()`, any of which the language of the IDE must be in.
    pub languages: Vec<Vec<String>>,
    /// The `[attribute]` tests.
    pub attributes: Vec<AttributeTest>,
    /// The part a pseudo-element names.
    pub pseudo_element: Option<Part>,
    /// The `:is()`, `:where()`, `:not()` and `:has()` groups, and `&`.
    pub groups: Vec<Group>,
    /// Whether it asks for the class of its component, or for what no class can say (`:root`).
    pub(crate) is_scoped: bool,
}

impl Group {
    fn weight(&self) -> u64 {
        let heaviest = self
            .selectors
            .iter()
            .filter(|_| !self.is_weightless)
            .map(|selector| selector.specificity)
            .max();
        heaviest.unwrap_or(0)
    }

    // A list of which no selector can match; under `:not()` that says nothing.
    fn is_dead(&self) -> bool {
        !self.is_negated && self.selectors.iter().all(ComplexSelector::is_dead)
    }
}

impl Compound {
    // Every selector inside it: those of its groups and the `of S` of its positions.
    fn inner(&self) -> impl Iterator<Item = &ComplexSelector> {
        let counted = self.nths.iter().filter_map(|nth| nth.among.as_deref());
        let grouped = self.groups.iter().map(|group| &*group.selectors);
        grouped.chain(counted).flatten()
    }

    fn is_stateful(&self) -> bool {
        self.pseudos.iter().any(|pseudo| pseudo.is_host_state())
            || self.inner().any(|selector| selector.is_stateful)
    }

    fn is_relational(&self) -> bool {
        !self.nths.is_empty()
            || self.pseudos.iter().any(|pseudo| pseudo.is_relational())
            || self.groups.iter().any(|group| group.relations.is_some())
            || self.inner().any(|selector| selector.is_relational)
    }

    fn is_dead(&self) -> bool {
        self.pseudos.contains(&SimplePseudo::Never) || self.groups.iter().any(Group::is_dead)
    }

    fn weight(&self) -> u64 {
        let simple = self.classes.len()
            + self.pseudos.len()
            + self.nths.len()
            + self.languages.len()
            + self.attributes.len();
        let types = usize::from(self.tag.is_some()) + usize::from(self.pseudo_element.is_some());
        let count = |found: usize| u64::try_from(found).unwrap_or(u64::MAX);
        let counted: u64 = self
            .nths
            .iter()
            .filter_map(|nth| nth.among.as_deref())
            .filter_map(|among| among.iter().map(|selector| selector.specificity).max())
            .sum();
        let grouped: u64 = self.groups.iter().map(Group::weight).sum();
        count(self.ids.len()) * ID_WEIGHT
            + count(simple) * CLASS_WEIGHT
            + count(types)
            + counted
            + grouped
    }

    // Whether it names nothing but `*` or `:root`.
    fn is_broad(&self) -> bool {
        let is_named = self.tag.is_some() || !self.ids.is_empty() || !self.classes.is_empty();
        !is_named
            && self
                .groups
                .iter()
                .filter(|group| !group.is_negated && group.relations.is_none())
                .all(|group| group.selectors.iter().any(ComplexSelector::is_broad))
    }
}

/// A selector without commas.
#[derive(Debug, Clone)]
pub struct ComplexSelector {
    /// The compounds from the left.
    pub compounds: Vec<Compound>,
    /// The combinator before each compound after the first.
    pub combinators: Vec<Combinator>,
    /// `id × 10000 + (class, pseudo-class, attribute) × 100 + (tag, pseudo-element)`.
    pub specificity: u64,
    /// The part of the element the rule styles, `None` for the element itself.
    pub pseudo_element: Option<Part>,
    /// Whether a state the host reports (`:hover`, `:active`, `:focus`) decides the match.
    pub is_stateful: bool,
    /// Whether other elements decide the match (`:has()`, siblings, positions, `:focus-within`),
    /// so a change anywhere in the tree may restyle it.
    pub is_relational: bool,
}

/// What the rightmost compound of a selector names, to file its rule by.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum FilingKey<'a> {
    Identifier(&'a str),
    Class(&'a str),
    Tag(&'a str),
    Anything,
}

impl ComplexSelector {
    pub(crate) fn new(compounds: Vec<Compound>, combinators: Vec<Combinator>) -> Self {
        Self {
            specificity: compounds.iter().map(Compound::weight).sum(),
            pseudo_element: compounds
                .last()
                .and_then(|compound| compound.pseudo_element),
            is_stateful: compounds.iter().any(Compound::is_stateful),
            is_relational: compounds.iter().any(Compound::is_relational)
                || combinators.iter().any(|combinator| combinator.is_sibling()),
            compounds,
            combinators,
        }
    }

    /// Whether nothing in an IDE can match it.
    pub(crate) fn is_dead(&self) -> bool {
        self.compounds.iter().any(Compound::is_dead)
    }

    /// Whether the element it picks is known to be one of the component's own.
    pub(crate) fn is_scoped(&self) -> bool {
        self.compounds.last().is_some_and(|last| last.is_scoped)
    }

    /// Adds the attributes whose value decides a match, those of its groups too.
    pub(crate) fn add_read_attributes(&self, out: &mut HashSet<String>) {
        for compound in &self.compounds {
            out.extend(compound.attributes.iter().map(|test| test.name.clone()));
            let asked = compound
                .pseudos
                .iter()
                .flat_map(|pseudo| pseudo.attributes());
            out.extend(asked.map(|name| (*name).to_owned()));
            for selector in compound.inner() {
                selector.add_read_attributes(out);
            }
        }
    }

    /// Adds what an element must be named to be picked: each key of an `:is()` is one of its own.
    pub(crate) fn add_filing_keys<'a>(&'a self, out: &mut Vec<FilingKey<'a>>) {
        let Some(last) = self.compounds.last() else {
            return;
        };

        let own = last
            .ids
            .first()
            .map(|id| FilingKey::Identifier(id))
            .or_else(|| last.classes.first().map(|class| FilingKey::Class(class)))
            .or_else(|| last.tag.as_deref().map(FilingKey::Tag));
        if let Some(own) = own {
            out.push(own);
            return;
        }

        let group = last
            .groups
            .iter()
            .find(|group| !group.is_negated && group.relations.is_none());
        let Some(group) = group else {
            out.push(FilingKey::Anything);
            return;
        };

        for selector in group.selectors.iter() {
            selector.add_filing_keys(out);
        }
    }

    /// Whether the selector names nothing but `*` or `:root` at its right: a property that does
    /// nothing on what it picks is no mistake.
    pub fn is_broad(&self) -> bool {
        self.compounds.last().is_some_and(Compound::is_broad)
    }
}
