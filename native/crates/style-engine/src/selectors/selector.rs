//! A selector parsed: its compounds from the left, the combinators between them, and the weight
//! the cascade ranks it by.

use crate::selectors::parts::Part;

const ID_WEIGHT: u64 = 10_000;
const CLASS_WEIGHT: u64 = 100;

/// How a compound hangs from the one before it.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Combinator {
    /// ` `: anywhere below it.
    Descendant,
    /// `>`: right below it.
    Child,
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
}

/// Every simple pseudo-class by name, in the order the error names them.
pub(crate) const SIMPLE_PSEUDOS: [(&str, SimplePseudo); 8] = [
    ("root", SimplePseudo::Root),
    ("disabled", SimplePseudo::Disabled),
    ("enabled", SimplePseudo::Enabled),
    ("hover", SimplePseudo::Hover),
    ("active", SimplePseudo::Active),
    ("focus", SimplePseudo::Focus),
    ("checked", SimplePseudo::Checked),
    ("indeterminate", SimplePseudo::Indeterminate),
];

impl SimplePseudo {
    fn is_host_state(self) -> bool {
        matches!(self, Self::Hover | Self::Active | Self::Focus)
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
}

fn specificity_of(compounds: &[Compound]) -> u64 {
    let mut total = 0;
    for compound in compounds {
        total += compound.id.as_ref().map_or(0, |_| ID_WEIGHT);
        let simple = compound.classes.len() + compound.pseudos.len() + compound.attributes.len();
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
            compounds,
            combinators,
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
