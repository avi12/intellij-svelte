//! `@media` and `@container` queries: read once per stylesheet, asked per environment.

mod feature;
mod parse;

use std::cmp::Ordering;

use crate::environment::Environment;
use crate::environment::HostEnvironment;
use feature::{Feature, Reading};

pub use parse::{parse_container_query, parse_media_query};

#[derive(Debug, Clone, Copy)]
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

#[derive(Debug, Clone, Copy)]
pub(crate) enum Operand {
    /// The feature itself.
    Reading,
    Value(f64),
}

#[derive(Debug, Clone)]
pub(crate) enum Test {
    Type(bool),
    Boolean(Feature),
    Keyword(Feature, String),
    Compare(Feature, Comparison, f64),
    Range(Feature, Vec<Operand>, Vec<Comparison>),
    Group {
        operands: Vec<Test>,
        is_or: bool,
        is_negated: bool,
    },
}

impl Test {
    fn feature(&self) -> Option<Feature> {
        match self {
            Self::Boolean(feature)
            | Self::Keyword(feature, _)
            | Self::Compare(feature, ..)
            | Self::Range(feature, ..) => Some(*feature),
            Self::Type(_) | Self::Group { .. } => None,
        }
    }

    fn matches(&self, environment: &Environment, unanswered: &mut Vec<&'static str>) -> bool {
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
                Reading::Keyword(word) => word != "none",
            },
            Self::Keyword(feature, wanted) => {
                matches!(feature.read(environment), Reading::Keyword(word) if word == wanted)
            }
            Self::Compare(feature, comparison, wanted) => {
                matches!(feature.read(environment), Reading::Number(value) if comparison.holds(value, *wanted))
            }
            Self::Range(feature, operands, comparisons) => {
                let Reading::Number(reading) = feature.read(environment) else {
                    return false;
                };

                let values: Vec<f64> = operands
                    .iter()
                    .map(|operand| match operand {
                        Operand::Reading => reading,
                        Operand::Value(value) => *value,
                    })
                    .collect();
                values
                    .iter()
                    .zip(values.iter().skip(1))
                    .zip(comparisons)
                    .all(|((left, right), comparison)| comparison.holds(*left, *right))
            }
            Self::Group {
                operands,
                is_or,
                is_negated,
            } => {
                // Every operand is asked, so every unanswerable feature is reported.
                let results: Vec<bool> = operands
                    .iter()
                    .map(|operand| operand.matches(environment, unanswered))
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
}

impl MediaQuery {
    /// Whether any query matches; the features the host cannot answer are added to `unanswered`.
    pub fn matches(&self, environment: &Environment, unanswered: &mut Vec<&'static str>) -> bool {
        self.queries
            .iter()
            .any(|query| query.matches(environment, unanswered))
    }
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

/// One `@container`: which container it asks, and what about its size.
#[derive(Debug, Clone)]
pub struct ContainerQuery {
    /// The container's name, `None` for the nearest one.
    pub name: Option<String>,
    /// The size condition.
    pub test: MediaQuery,
}
