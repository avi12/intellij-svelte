//! A calculation as a tree, worked out as far as its parts are known. What stays is what depends on
//! a percentage of something only the host knows.

use crate::values::evaluate::math::function::{Function, Gives, Takes};
use crate::values::evaluate::math::kind::{Base, Kind};

const PERCENT: f64 = 100.0;

/// A calculation, simplified as it is built.
#[derive(Debug, Clone, PartialEq)]
pub(crate) enum Node {
    Value {
        amount: f64,
        kind: Kind,
    },
    /// Two or more terms, no two of the same type.
    Sum(Vec<Node>),
    Product(Vec<Node>),
    /// One over it.
    Invert(Box<Node>),
    Call(Function, Vec<Node>),
    /// A length only the layout can tell, written as the host reads it: `anchor(--tip bottom)`.
    Asked(String),
}

impl Node {
    pub(crate) fn number(amount: f64) -> Self {
        Self::Value {
            amount,
            kind: Kind::NUMBER,
        }
    }

    pub(crate) fn amount(amount: f64, base: Base) -> Self {
        Self::Value {
            amount,
            kind: Kind::one(base),
        }
    }

    /// The type, `None` when the parts do not fit together.
    pub(crate) fn kind(&self) -> Option<Kind> {
        match self {
            Self::Value { kind, .. } => Some(*kind),
            Self::Asked(_) => Some(Kind::one(Base::Length)),
            Self::Sum(terms) => common_kind(terms),
            Self::Product(factors) => factors.iter().try_fold(Kind::NUMBER, |total, factor| {
                Some(total.times(factor.kind()?))
            }),
            Self::Invert(inner) => inner.kind().map(Kind::inverse),
            Self::Call(function, arguments) => match function.signature().gives {
                Gives::Same => common_kind(arguments),
                Gives::Number => Some(Kind::NUMBER),
                Gives::Angle => Some(Kind::one(Base::Angle)),
            },
        }
    }

    /// The amount, when it is known and is of `base` (`None` for a plain number).
    pub(crate) fn amount_in(&self, base: Option<Base>) -> Option<f64> {
        let wanted = base.map_or(Kind::NUMBER, Kind::one);
        match self {
            Self::Value { amount, kind } if *kind == wanted => Some(*amount),
            _ => None,
        }
    }

    pub(crate) fn negated(self) -> Option<Self> {
        product(vec![Self::number(-1.0), self])
    }

    /// The tree with every percentage written as that share of `whole`, an amount of `base`.
    pub(crate) fn with_whole(self, whole: f64, base: Base) -> Option<Self> {
        let each = |parts: Vec<Self>| {
            parts
                .into_iter()
                .map(|part| part.with_whole(whole, base))
                .collect::<Option<Vec<_>>>()
        };
        match self {
            Self::Value { amount, kind } => Some(Self::Value {
                amount: amount * (whole / PERCENT).powi(i32::from(kind.percents())),
                kind: kind.hinted(base),
            }),
            Self::Asked(text) => Some(Self::Asked(text)),
            Self::Sum(terms) => sum(each(terms)?),
            Self::Product(factors) => product(each(factors)?),
            Self::Invert(inner) => invert(inner.with_whole(whole, base)?),
            Self::Call(function, arguments) => call(function, each(arguments)?),
        }
    }
}

fn common_kind(parts: &[Node]) -> Option<Kind> {
    let mut kinds = parts.iter().map(Node::kind);
    let first = kinds.next()??;
    kinds.try_fold(first, |found, next| found.common(next?))
}

/// The sum of the terms, amounts of one type added up.
pub(crate) fn sum(terms: Vec<Node>) -> Option<Node> {
    common_kind(&terms)?;
    let mut merged: Vec<Node> = Vec::with_capacity(terms.len());
    let flat = terms.into_iter().flat_map(|term| match term {
        Node::Sum(inner) => inner,
        other => vec![other],
    });
    for term in flat {
        let Node::Value { amount, kind } = term else {
            merged.push(term);
            continue;
        };
        let same = merged.iter_mut().find_map(|found| match found {
            Node::Value {
                amount: total,
                kind: own,
            } if *own == kind => Some(total),
            _ => None,
        });
        match same {
            Some(total) => *total += amount,
            None => merged.push(Node::Value { amount, kind }),
        }
    }

    Some(single_or(merged, Node::Sum))
}

fn single_or(mut parts: Vec<Node>, many: fn(Vec<Node>) -> Node) -> Node {
    match parts.pop() {
        Some(only) if parts.is_empty() => only,
        Some(last) => {
            parts.push(last);
            many(parts)
        }
        None => many(parts),
    }
}

/// The product of the factors; a number goes into a sum, so what is linear stays a plain sum.
pub(crate) fn product(factors: Vec<Node>) -> Option<Node> {
    let mut settled = (1.0, Kind::NUMBER);
    let mut shares = (1.0, Kind::NUMBER);
    let mut rest = Vec::new();
    let flat = factors.into_iter().flat_map(|factor| match factor {
        Node::Product(inner) => inner,
        other => vec![other],
    });
    for factor in flat {
        let Node::Value { amount, kind } = factor else {
            rest.push(factor);
            continue;
        };
        let slot = if kind.is_share() {
            &mut shares
        } else {
            &mut settled
        };
        *slot = (slot.0 * amount, slot.1.times(kind));
    }

    let is_plain = settled.1.is_number() || shares.1.is_number();
    let value = is_plain.then(|| Node::Value {
        amount: settled.0 * shares.0,
        kind: settled.1.times(shares.1),
    });
    let Some(value) = value else {
        rest.push(Node::Value {
            amount: settled.0,
            kind: settled.1,
        });
        rest.push(Node::Value {
            amount: shares.0,
            kind: shares.1,
        });
        return Some(Node::Product(rest));
    };
    match (rest.pop(), rest.is_empty()) {
        (None, _) => Some(value),
        (Some(Node::Sum(terms)), true) if value.amount_in(None).is_some() => sum(terms
            .into_iter()
            .map(|term| product(vec![value.clone(), term]))
            .collect::<Option<_>>()?),
        (Some(only), true) if value == Node::number(1.0) => Some(only),
        (Some(last), _) => {
            rest.push(last);
            let is_scaled = value != Node::number(1.0);
            if is_scaled {
                rest.insert(0, value);
            }

            Some(Node::Product(rest))
        }
    }
}

/// One over a calculation.
pub(crate) fn invert(node: Node) -> Option<Node> {
    match node {
        Node::Value { amount, kind } => Some(Node::Value {
            amount: 1.0 / amount,
            kind: kind.inverse(),
        }),
        Node::Product(factors) => product(
            factors
                .into_iter()
                .map(invert)
                .collect::<Option<Vec<_>>>()?,
        ),
        Node::Invert(inner) => Some(*inner),
        other => Some(Node::Invert(Box::new(other))),
    }
}

fn takes_kind(takes: Takes, kind: Kind) -> bool {
    match takes {
        Takes::Alike => true,
        Takes::Numbers => kind.is_number(),
        Takes::Turn => kind.is_number() || kind == Kind::one(Base::Angle),
    }
}

/// The function called, worked out when every argument is known; `None` for arguments it does not
/// take, and for one whose arguments depend on a percentage where only a number would do.
pub(crate) fn call(function: Function, arguments: Vec<Node>) -> Option<Node> {
    let signature = function.signature();
    let kind = common_kind(&arguments)?;
    let is_callable =
        signature.arguments.contains(&arguments.len()) && takes_kind(signature.takes, kind);
    if !is_callable {
        return None;
    }

    let known: Option<Vec<f64>> = arguments
        .iter()
        .map(|argument| match argument {
            Node::Value { amount, kind: own } if *own == kind => Some(*amount),
            _ => None,
        })
        .collect();
    let Some(mut amounts) = known else {
        let can_wait = signature.takes == Takes::Alike && signature.gives != Gives::Angle;
        return can_wait.then_some(Node::Call(function, arguments));
    };
    let is_radians = signature.takes == Takes::Turn && kind.is_number();
    if is_radians {
        for amount in &mut amounts {
            *amount = amount.to_degrees();
        }
    }

    let amount = function.call(&amounts);
    let kind = match signature.gives {
        Gives::Same => kind,
        Gives::Number => Kind::NUMBER,
        Gives::Angle => Kind::one(Base::Angle),
    };
    Some(Node::Value { amount, kind })
}
