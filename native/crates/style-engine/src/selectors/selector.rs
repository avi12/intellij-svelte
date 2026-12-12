//! A selector parsed: its compounds from the left, the combinators between them, and the weight
//! the cascade ranks it by.

use std::collections::HashSet;

use crate::selectors::parts::Part;

/// The attribute that holds an element's own text.
pub(super) const TEXT_ATTRIBUTE: &str = "text";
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

/// A pseudo-class a selector may name without arguments.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SimplePseudo {
    /// `:root`.
    Root,
    /// `:disabled`.
    Disabled,
    /// `:enabled`.
    Enabled,
    /// `:hover`.
    Hover,
    /// `:active`.
    Active,
    /// `:focus`.
    Focus,
    /// `:checked`.
    Checked,
    /// `:indeterminate`.
    Indeterminate,
    /// `:focus-visible`: the focus, which in an IDE always shows.
    FocusVisible,
    /// `:focus-within`: the focus is on it or on an element inside it.
    FocusWithin,
    /// `:first-child`.
    FirstChild,
    /// `:last-child`.
    LastChild,
    /// `:only-child`.
    OnlyChild,
    /// `:first-of-type`.
    FirstOfType,
    /// `:last-of-type`.
    LastOfType,
    /// `:only-of-type`.
    OnlyOfType,
    /// `:empty`: no child element and no text.
    Empty,
}

/// Every simple pseudo-class by name, in the order the error names them.
pub(crate) const SIMPLE_PSEUDOS: [(&str, SimplePseudo); 17] = [
    ("root", SimplePseudo::Root),
    ("disabled", SimplePseudo::Disabled),
    ("enabled", SimplePseudo::Enabled),
    ("hover", SimplePseudo::Hover),
    ("active", SimplePseudo::Active),
    ("focus", SimplePseudo::Focus),
    ("checked", SimplePseudo::Checked),
    ("indeterminate", SimplePseudo::Indeterminate),
    ("focus-visible", SimplePseudo::FocusVisible),
    ("focus-within", SimplePseudo::FocusWithin),
    ("first-child", SimplePseudo::FirstChild),
    ("last-child", SimplePseudo::LastChild),
    ("only-child", SimplePseudo::OnlyChild),
    ("first-of-type", SimplePseudo::FirstOfType),
    ("last-of-type", SimplePseudo::LastOfType),
    ("only-of-type", SimplePseudo::OnlyOfType),
    ("empty", SimplePseudo::Empty),
];

/// The functional pseudo-classes that count siblings, by name.
pub(crate) const NTH_PSEUDOS: [&str; 4] = [
    "nth-child",
    "nth-last-child",
    "nth-of-type",
    "nth-last-of-type",
];

impl SimplePseudo {
    fn is_host_state(self) -> bool {
        matches!(
            self,
            Self::Hover | Self::Active | Self::Focus | Self::FocusVisible | Self::FocusWithin
        )
    }

    // Whether the match depends on other elements, so a change elsewhere restyles it.
    fn is_relational(self) -> bool {
        matches!(
            self,
            Self::FocusWithin
                | Self::FirstChild
                | Self::LastChild
                | Self::OnlyChild
                | Self::FirstOfType
                | Self::LastOfType
                | Self::OnlyOfType
                | Self::Empty
        )
    }
}

/// `:nth-child(An+B)` and its kin: the positions `A × n + B` for n from 0, counted from 1.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Nth {
    /// The step `A`.
    pub step: i64,
    /// The offset `B`.
    pub offset: i64,
    /// Counted from the last sibling (`nth-last-*`).
    pub is_from_end: bool,
    /// Only siblings with the same tag count (`*-of-type`).
    pub is_of_type: bool,
}

impl Nth {
    /// Whether the 1-based position is one of `A × n + B`.
    pub fn includes(self, position: i64) -> bool {
        let distance = position - self.offset;
        let is_step = self.step == 0;
        if is_step {
            return distance == 0;
        }

        distance % self.step == 0 && distance / self.step >= 0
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
}

/// `:is()`, `:where()`, `:not()` or `:has()`: selector lists the element must match, or must not.
#[derive(Debug, Clone)]
pub struct Group {
    /// `:not()`.
    pub is_negated: bool,
    /// `:where()`.
    pub is_weightless: bool,
    /// The selectors of the list.
    pub selectors: Vec<ComplexSelector>,
    /// `:has()` only: how each selector hangs from the element.
    pub relations: Option<Vec<Combinator>>,
}

/// The simple selectors between two combinators.
#[derive(Debug, Clone, Default)]
pub struct Compound {
    /// The tag, lower case; `None` for `*` or none.
    pub tag: Option<String>,
    /// The `#id`.
    pub id: Option<String>,
    /// The `.class`es.
    pub classes: Vec<String>,
    /// The simple pseudo-classes.
    pub pseudos: Vec<SimplePseudo>,
    /// The `:nth-*()` pseudo-classes.
    pub nths: Vec<Nth>,
    /// The `[attribute]` tests.
    pub attributes: Vec<AttributeTest>,
    /// The part a pseudo-element names.
    pub pseudo_element: Option<Part>,
    /// The `:is()`, `:where()`, `:not()` and `:has()` groups.
    pub groups: Vec<Group>,
}

impl Compound {
    fn is_stateful(&self) -> bool {
        self.pseudos.iter().any(|pseudo| pseudo.is_host_state())
            || self
                .groups
                .iter()
                .any(|group| group.selectors.iter().any(|selector| selector.is_stateful))
    }

    fn is_relational(&self) -> bool {
        !self.nths.is_empty()
            || self.pseudos.iter().any(|pseudo| pseudo.is_relational())
            || self.groups.iter().any(|group| {
                group.relations.is_some()
                    || group
                        .selectors
                        .iter()
                        .any(|selector| selector.is_relational)
            })
    }
}

/// A selector without commas.
#[derive(Debug, Clone)]
pub struct ComplexSelector {
    /// The compounds from the left.
    pub compounds: Vec<Compound>,
    /// The combinator before each compound after the first.
    pub combinators: Vec<Combinator>,
    /// `id × 10000 + (class, pseudo-class, attribute) × 100 + tag`.
    pub specificity: u64,
    /// The part of the element the rule styles, `None` for the element itself.
    pub pseudo_element: Option<Part>,
    /// Whether a state the host reports (`:hover`, `:active`, `:focus`) decides the match.
    pub is_stateful: bool,
    /// Whether other elements decide the match (`:has()`, siblings, positions, `:focus-within`),
    /// so a change anywhere in the tree may restyle it.
    pub is_relational: bool,
}

fn specificity_of(compounds: &[Compound]) -> u64 {
    let mut total = 0;
    for compound in compounds {
        total += compound.id.as_ref().map_or(0, |_| ID_WEIGHT);
        let simple = compound.classes.len()
            + compound.pseudos.len()
            + compound.nths.len()
            + compound.attributes.len();
        total += u64::try_from(simple).unwrap_or(u64::MAX) * CLASS_WEIGHT;
        total += compound.tag.as_ref().map_or(0, |_| 1);
        for group in compound.groups.iter().filter(|group| !group.is_weightless) {
            let heaviest = group
                .selectors
                .iter()
                .map(|selector| selector.specificity)
                .max();
            total += heaviest.unwrap_or(0);
        }
    }

    total
}

impl ComplexSelector {
    pub(crate) fn new(compounds: Vec<Compound>, combinators: Vec<Combinator>) -> Self {
        Self {
            specificity: specificity_of(&compounds),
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

    /// Adds the attributes whose value decides a match, those of its groups too.
    pub(crate) fn add_read_attributes(&self, out: &mut HashSet<String>) {
        for compound in &self.compounds {
            out.extend(compound.attributes.iter().map(|test| test.name.clone()));
            if compound.pseudos.contains(&SimplePseudo::Empty) {
                out.insert(TEXT_ATTRIBUTE.to_owned());
            }

            for selector in compound.groups.iter().flat_map(|group| &group.selectors) {
                selector.add_read_attributes(out);
            }
        }
    }

    /// Whether the selector names nothing but `*` or `:root` at its right: a property that does
    /// nothing on what it picks is no mistake.
    pub fn is_broad(&self) -> bool {
        self.compounds
            .last()
            .is_some_and(|last| last.tag.is_none() && last.classes.is_empty() && last.id.is_none())
    }
}
