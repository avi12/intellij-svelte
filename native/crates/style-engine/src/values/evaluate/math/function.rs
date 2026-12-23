//! The math functions of CSS Values 4, over plain numbers in the canonical units.

use std::ops::RangeInclusive;

use crate::javascript::number::js_extreme;

/// How `round()` picks one of the two multiples around a value.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Strategy {
    Nearest,
    Higher,
    Lower,
    ToZero,
}

/// A function that stays in a calculation while one of its arguments is not known.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Function {
    Min,
    Max,
    Hypot,
    Round(Strategy),
    Mod,
    Rem,
    Abs,
    Sign,
    Sin,
    Cos,
    Tan,
    Asin,
    Acos,
    Atan,
    Atan2,
    Pow,
    Sqrt,
    Log,
    Exp,
}

/// What the arguments may be.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Takes {
    /// Anything, all of the same type.
    Alike,
    Numbers,
    /// A number, read as radians, or an angle.
    Turn,
}

/// What comes out.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Gives {
    /// The type of the arguments.
    Same,
    Number,
    Angle,
}

/// What a function takes and gives.
pub(crate) struct Signature {
    pub(crate) arguments: RangeInclusive<usize>,
    pub(crate) takes: Takes,
    pub(crate) gives: Gives,
}

const NAMES: [(&str, Function); 19] = [
    ("min", Function::Min),
    ("max", Function::Max),
    ("hypot", Function::Hypot),
    ("round", Function::Round(Strategy::Nearest)),
    ("mod", Function::Mod),
    ("rem", Function::Rem),
    ("abs", Function::Abs),
    ("sign", Function::Sign),
    ("sin", Function::Sin),
    ("cos", Function::Cos),
    ("tan", Function::Tan),
    ("asin", Function::Asin),
    ("acos", Function::Acos),
    ("atan", Function::Atan),
    ("atan2", Function::Atan2),
    ("pow", Function::Pow),
    ("sqrt", Function::Sqrt),
    ("log", Function::Log),
    ("exp", Function::Exp),
];

const STRATEGIES: [(&str, Strategy); 4] = [
    ("nearest", Strategy::Nearest),
    ("up", Strategy::Higher),
    ("down", Strategy::Lower),
    ("to-zero", Strategy::ToZero),
];

const HALF: f64 = 0.5;
const PAIR: usize = 2;

impl Strategy {
    pub(crate) fn named(name: &str) -> Option<Self> {
        STRATEGIES
            .iter()
            .find(|(written, _)| *written == name)
            .map(|(_, strategy)| *strategy)
    }

    pub(crate) fn name(self) -> &'static str {
        STRATEGIES
            .iter()
            .find(|(_, strategy)| *strategy == self)
            .map_or("", |(name, _)| name)
    }
}

impl Function {
    pub(crate) fn named(name: &str) -> Option<Self> {
        NAMES
            .iter()
            .find(|(written, _)| *written == name)
            .map(|(_, function)| *function)
    }

    pub(crate) fn name(self) -> &'static str {
        if matches!(self, Self::Round(_)) {
            return "round";
        }

        NAMES
            .iter()
            .find(|(_, function)| *function == self)
            .map_or("", |(name, _)| name)
    }

    pub(crate) fn signature(self) -> Signature {
        let (arguments, takes, gives) = match self {
            Self::Min | Self::Max | Self::Hypot => (1..=usize::MAX, Takes::Alike, Gives::Same),
            Self::Round(_) | Self::Mod | Self::Rem => (PAIR..=PAIR, Takes::Alike, Gives::Same),
            Self::Abs => (1..=1, Takes::Alike, Gives::Same),
            Self::Sign => (1..=1, Takes::Alike, Gives::Number),
            Self::Sin | Self::Cos | Self::Tan => (1..=1, Takes::Turn, Gives::Number),
            Self::Asin | Self::Acos | Self::Atan => (1..=1, Takes::Numbers, Gives::Angle),
            Self::Atan2 => (PAIR..=PAIR, Takes::Alike, Gives::Angle),
            Self::Pow => (PAIR..=PAIR, Takes::Numbers, Gives::Number),
            Self::Log => (1..=PAIR, Takes::Numbers, Gives::Number),
            Self::Sqrt | Self::Exp => (1..=1, Takes::Numbers, Gives::Number),
        };
        Signature {
            arguments,
            takes,
            gives,
        }
    }

    /// The result, angles in degrees; `NaN` when an argument is missing.
    pub(crate) fn call(self, arguments: &[f64]) -> f64 {
        let first = arguments.first().copied().unwrap_or(f64::NAN);
        let second = arguments.get(1).copied();
        let other = second.unwrap_or(f64::NAN);
        match self {
            Self::Min => js_extreme(arguments, false),
            Self::Max => js_extreme(arguments, true),
            Self::Hypot => arguments
                .iter()
                .fold(0.0, |total: f64, amount| total.hypot(*amount)),
            Self::Round(strategy) => rounded(strategy, first, other),
            Self::Mod => modulus(first, other),
            Self::Rem => first % other,
            Self::Abs => first.abs(),
            Self::Sign => sign(first),
            Self::Sin => first.to_radians().sin(),
            Self::Cos => first.to_radians().cos(),
            Self::Tan => tangent(first),
            Self::Asin => first.asin().to_degrees(),
            Self::Acos => first.acos().to_degrees(),
            Self::Atan => first.atan().to_degrees(),
            Self::Atan2 => first.atan2(other).to_degrees(),
            Self::Pow => first.powf(other),
            Self::Sqrt => first.sqrt(),
            Self::Log => second.map_or_else(|| first.ln(), |base| first.ln() / base.ln()),
            Self::Exp => first.exp(),
        }
    }
}

// A quarter turn has no tangent, which a sine over a rounded cosine would only come near.
fn tangent(degrees: f64) -> f64 {
    const HALF_TURN: f64 = 180.0;
    const QUARTER_TURN: f64 = 90.0;
    let rest = degrees % HALF_TURN;
    let is_vertical = (rest.abs() - QUARTER_TURN).abs() < f64::EPSILON;
    if !is_vertical {
        return degrees.to_radians().tan();
    }

    let is_up = degrees.rem_euclid(HALF_TURN + HALF_TURN) < HALF_TURN;
    if is_up {
        f64::INFINITY
    } else {
        f64::NEG_INFINITY
    }
}

fn sign(amount: f64) -> f64 {
    let is_kept = amount == 0.0 || amount.is_nan();
    if is_kept {
        amount
    } else {
        amount.signum()
    }
}

// The sign of the second, where `rem()` takes the sign of the first.
fn modulus(amount: f64, step: f64) -> f64 {
    let is_endless = step.is_infinite() && amount.is_finite();
    if is_endless {
        let is_same_side = amount.is_sign_negative() == step.is_sign_negative();
        return if is_same_side { amount } else { f64::NAN };
    }

    amount - step * (amount / step).floor()
}

fn rounded_to_endless(strategy: Strategy, amount: f64) -> f64 {
    let zero = 0.0_f64.copysign(amount);
    match strategy {
        Strategy::Higher if amount > 0.0 => f64::INFINITY,
        Strategy::Lower if amount < 0.0 => f64::NEG_INFINITY,
        _ => zero,
    }
}

fn rounded(strategy: Strategy, amount: f64, step: f64) -> f64 {
    let is_undefined = step == 0.0 || (amount.is_infinite() && step.is_infinite());
    if is_undefined {
        return f64::NAN;
    }

    if amount.is_infinite() {
        return amount;
    }

    if step.is_infinite() {
        return rounded_to_endless(strategy, amount);
    }

    let step = step.abs();
    let steps = amount / step;
    let whole = match strategy {
        Strategy::Nearest => (steps + HALF).floor(),
        Strategy::Higher => steps.ceil(),
        Strategy::Lower => steps.floor(),
        Strategy::ToZero => steps.trunc(),
    };
    // A result of zero keeps the side it was rounded from.
    let is_zero = whole == 0.0;
    if is_zero {
        0.0_f64.copysign(amount)
    } else {
        whole * step
    }
}
