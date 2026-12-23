//! What a calculation counts in: the units of CSS, each to a power, so `10px * 2px / 1px` is a
//! length again (CSS Values 4, "Type Checking").

/// A family of units that convert into each other.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Base {
    /// `px` and every other length.
    Length,
    /// `deg`, `grad`, `rad` and `turn`.
    Angle,
    /// `s` and `ms`.
    Time,
    /// `Hz` and `kHz`.
    Frequency,
    /// `dppx`, `x`, `dpi` and `dpcm`.
    Resolution,
    /// `fr`.
    Flex,
    /// `%`.
    Percent,
}

const BASES: [Base; 7] = [
    Base::Length,
    Base::Angle,
    Base::Time,
    Base::Frequency,
    Base::Resolution,
    Base::Flex,
    Base::Percent,
];

// What a percentage may be a share of, where a calculation mixes the two.
const SHARED: [Base; 4] = [Base::Length, Base::Angle, Base::Time, Base::Frequency];

impl Base {
    /// The unit an amount of it is written in once it is worked out.
    pub(crate) fn unit(self) -> &'static str {
        match self {
            Self::Length => "px",
            Self::Angle => "deg",
            Self::Time => "s",
            Self::Frequency => "hz",
            Self::Resolution => "dppx",
            Self::Flex => "fr",
            Self::Percent => "%",
        }
    }
}

/// The type of a calculation: the power of each base.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct Kind([i8; BASES.len()]);

impl Kind {
    pub(crate) const NUMBER: Self = Self([0; BASES.len()]);

    pub(crate) fn one(base: Base) -> Self {
        Self(BASES.map(|other| i8::from(other == base)))
    }

    pub(crate) fn is_number(self) -> bool {
        self == Self::NUMBER
    }

    /// The base it is one of, `None` for a number and for a square, say.
    pub(crate) fn base(self) -> Option<Base> {
        BASES.into_iter().find(|base| self == Self::one(*base))
    }

    /// The power of the percentage in it.
    pub(crate) fn percents(self) -> i8 {
        self.0.last().copied().unwrap_or_default()
    }

    /// Whether it counts percentages alone.
    pub(crate) fn is_share(self) -> bool {
        let is_plain = self.0.iter().rev().skip(1).all(|power| *power == 0);
        is_plain && self.percents() != 0
    }

    pub(crate) fn times(self, other: Self) -> Self {
        let mut powers = self.0;
        for (power, more) in powers.iter_mut().zip(other.0) {
            *power = power.saturating_add(more);
        }

        Self(powers)
    }

    pub(crate) fn inverse(self) -> Self {
        Self(self.0.map(i8::saturating_neg))
    }

    /// The type with each percentage taken as a share of `base`.
    pub(crate) fn hinted(self, base: Base) -> Self {
        let percents = self.percents();
        let mut powers = self.0;
        for (power, own) in powers.iter_mut().zip(BASES) {
            let is_base = own == base;
            if is_base {
                *power = power.saturating_add(percents);
            }

            let is_percent = own == Base::Percent;
            if is_percent {
                *power = 0;
            }
        }

        Self(powers)
    }

    /// The type of a sum of the two, `None` when they do not add up.
    pub(crate) fn common(self, other: Self) -> Option<Self> {
        let is_same = self == other;
        if is_same {
            return Some(self);
        }

        SHARED
            .into_iter()
            .map(|base| (self.hinted(base), other.hinted(base)))
            .find(|(one, two)| one == two)
            .map(|(one, _)| one)
    }
}
