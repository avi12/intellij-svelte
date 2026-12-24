//! `@media` and `@container` queries: read once per stylesheet, asked per environment.

mod feature;
mod parse;
mod scroll;
mod style;

use std::cmp::Ordering;
use std::collections::HashMap;

use crate::environment::{Environment, HostEnvironment};
use crate::selectors::parts::HostStates;
use crate::values::units::Units;
use feature::{Feature, Kind, Reading};
use scroll::ScrollTest;

pub use parse::{parse_container_query, parse_media_query, parse_media_query_with};
pub(crate) use parse::{parse_custom_media, parse_if_condition};
pub(crate) use style::{StyleSource, StyleTest};

/// The `@custom-media` rules of a stylesheet, by name.
pub type CustomMedia = HashMap<String, MediaQuery>;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Comparison {
    AtMost,
    AtLeast,
    Below,
    Above,
    Equal,
}

impl Comparison {
    fn holds(self, left: f64, right: f64) -> bool {
        match left.partial_cmp(&right) {
            None => false,
            Some(Ordering::Less) => matches!(self, Self::AtMost | Self::Below),
            Some(Ordering::Greater) => matches!(self, Self::AtLeast | Self::Above),
            Some(Ordering::Equal) => matches!(self, Self::AtMost | Self::AtLeast | Self::Equal),
        }
    }
}

/// A number a feature is compared with. A length may count in a unit of the element it is asked
/// of, so it is kept as written beside what it is at the IDE's own font size.
#[derive(Debug, Clone)]
pub(crate) struct Amount {
    text: String,
    fixed: f64,
}

#[derive(Debug, Clone)]
pub(crate) enum Operand {
    /// The feature itself.
    Reading,
    Value(Amount),
}

#[derive(Debug, Clone)]
pub(crate) enum Test {
    /// Always, or never.
    Type(bool),
    Boolean(Feature),
    Keyword(Feature, String),
    Compare(Feature, Comparison, Amount),
    Range(Feature, Vec<Operand>, Vec<Comparison>),
    /// `style(...)`.
    Style(StyleTest),
    /// `scroll-state(...)`.
    Scroll(ScrollTest),
    /// `media(...)` in an `if()`.
    Media(MediaQuery),
    Group {
        operands: Vec<Test>,
        is_or: bool,
        is_negated: bool,
    },
}

/// What a query is asked of.
#[derive(Clone, Copy)]
pub(crate) struct Asked<'a> {
    pub(crate) environment: &'a Environment,
    /// What a relative length counts in, `None` for the IDE's own font size.
    pub(crate) units: Option<&'a Units>,
    /// What `style()` asks.
    pub(crate) style: Option<&'a StyleSource<'a>>,
    /// What `scroll-state()` asks.
    pub(crate) states: HostStates,
}

impl<'a> Asked<'a> {
    pub(crate) fn of_environment(environment: &'a Environment) -> Self {
        Self {
            environment,
            units: None,
            style: None,
            states: HostStates::default(),
        }
    }
}

impl Amount {
    fn number(&self, kind: Kind, asked: &Asked<'_>) -> f64 {
        asked
            .units
            .filter(|_| kind == Kind::Length)
            .and_then(|units| kind.number_with(&self.text, units))
            .unwrap_or(self.fixed)
    }
}

impl Test {
    fn feature(&self) -> Option<Feature> {
        match self {
            Self::Boolean(feature)
            | Self::Keyword(feature, _)
            | Self::Compare(feature, ..)
            | Self::Range(feature, ..) => Some(*feature),
            Self::Type(_)
            | Self::Style(_)
            | Self::Scroll(_)
            | Self::Media(_)
            | Self::Group { .. } => None,
        }
    }

    /// Adds what a container must answer for the test to be asked of it.
    fn add_needs(&self, needs: &mut Needs) {
        match self {
            Self::Style(_) => needs.is_style = true,
            Self::Scroll(_) => needs.is_scroll = true,
            Self::Group { operands, .. } => {
                for operand in operands {
                    operand.add_needs(needs);
                }
            }
            _ => {
                if let Some(feature) = self.feature() {
                    needs.size.is_width |= feature.reads_width();
                    needs.size.is_height |= feature.reads_height();
                }
            }
        }
    }

    fn matches(&self, asked: &Asked<'_>, unanswered: &mut Vec<&'static str>) -> bool {
        let environment = asked.environment;
        if let Some(feature) = self.feature() {
            let is_unknown = environment.unknown.contains(&feature.name);
            if is_unknown {
                unanswered.push(feature.name);
                return false;
            }
        }

        match self {
            Self::Type(is_matching) => *is_matching,
            Self::Boolean(feature) => match feature.read(environment) {
                Reading::Number(value) => value != 0.0,
                Reading::Keyword(word) => !matches!(word, "none" | "no-preference"),
            },
            Self::Keyword(feature, wanted) => {
                matches!(feature.read(environment), Reading::Keyword(word) if word == wanted)
            }
            Self::Compare(feature, comparison, wanted) => {
                let wanted = wanted.number(feature.kind, asked);
                matches!(feature.read(environment), Reading::Number(value) if comparison.holds(value, wanted))
            }
            Self::Range(feature, operands, comparisons) => {
                let Reading::Number(reading) = feature.read(environment) else {
                    return false;
                };

                let values: Vec<f64> = operands
                    .iter()
                    .map(|operand| match operand {
                        Operand::Reading => reading,
                        Operand::Value(value) => value.number(feature.kind, asked),
                    })
                    .collect();
                values
                    .iter()
                    .zip(values.iter().skip(1))
                    .zip(comparisons)
                    .all(|((left, right), comparison)| comparison.holds(*left, *right))
            }
            Self::Media(query) => query.holds(asked, unanswered),
            Self::Scroll(test) => test.matches(asked.states),
            Self::Style(test) => asked.style.is_some_and(|style| test.matches(style)),
            Self::Group {
                operands,
                is_or,
                is_negated,
            } => {
                // Every operand is asked, so every unanswerable feature is reported.
                let results: Vec<bool> = operands
                    .iter()
                    .map(|operand| operand.matches(asked, unanswered))
                    .collect();
                let is_matching = if *is_or {
                    results.contains(&true)
                } else {
                    !results.contains(&false)
                };
                is_matching != *is_negated
            }
        }
    }
}

/// A comma list of media queries.
#[derive(Debug, Clone)]
pub struct MediaQuery {
    queries: Vec<Test>,
    /// Why a query of the list is left out: as in CSS, the others still count.
    pub(crate) notes: Vec<String>,
}

impl MediaQuery {
    /// Whether any query matches; the features the host cannot answer are added to `unanswered`.
    pub fn matches(&self, environment: &Environment, unanswered: &mut Vec<&'static str>) -> bool {
        self.holds(&Asked::of_environment(environment), unanswered)
    }

    pub(crate) fn holds(&self, asked: &Asked<'_>, unanswered: &mut Vec<&'static str>) -> bool {
        self.queries
            .iter()
            .any(|query| query.matches(asked, unanswered))
    }

    /// What a container must answer for the query to be asked of it.
    pub(crate) fn needs(&self) -> Needs {
        let mut needs = Needs::default();
        for query in &self.queries {
            query.add_needs(&mut needs);
        }

        needs
    }
}

/// What a container query asks about.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct Needs {
    /// Which sizes.
    pub size: SizeNeeds,
    /// The container's style.
    pub is_style: bool,
    /// Its scroll state.
    pub is_scroll: bool,
}

/// Which sizes of a container a query asks.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct SizeNeeds {
    /// Its width.
    pub is_width: bool,
    /// Its height.
    pub is_height: bool,
}

/// The web's `matchMedia`: whether a query matches the user's setup, and the features it asked
/// that the host cannot answer. A window has no size of its own, so `width` and `height` match
/// nothing, and a query that cannot be read never matches.
pub fn match_media(
    query: &str,
    is_dark: bool,
    host: Option<&HostEnvironment>,
) -> (bool, Vec<&'static str>) {
    let mut unanswered = Vec::new();
    let Ok(parsed) = parse_media_query(query) else {
        return (false, unanswered);
    };

    let mut environment = Environment::default();
    if let Some(host) = host {
        environment.apply_host(host);
    }

    environment.is_dark = is_dark;
    environment.width = f64::NAN;
    environment.height = f64::NAN;
    let is_matching = parsed.matches(&environment, &mut unanswered);
    (is_matching, unanswered)
}

/// One `@container`: which container it asks, and what about it.
#[derive(Debug, Clone)]
pub struct ContainerQuery {
    /// The container's name, `None` for the nearest one that can answer.
    pub name: Option<String>,
    /// The condition; one that always holds when the query is a name alone.
    pub test: MediaQuery,
    /// What the container must be able to answer.
    pub needs: Needs,
}
