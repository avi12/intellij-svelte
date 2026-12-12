//! The media features the engine answers, and how each one's values are read.

use crate::environment::Environment;
use crate::javascript::number::js_trim;
use crate::values::units::absolute_length;

const DPI: f64 = 96.0;
const DPCM: f64 = 37.795_275_59;
const FEATURE_COUNT: usize = 22;

/// What a feature's value is written as.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Kind {
    Length,
    Ratio,
    Resolution,
    Number,
    Keyword,
}

impl Kind {
    pub(crate) fn name(self) -> &'static str {
        match self {
            Self::Length => "length",
            Self::Ratio => "ratio",
            Self::Resolution => "resolution",
            Self::Number => "number",
            Self::Keyword => "keyword",
        }
    }

    pub(crate) fn example(self) -> &'static str {
        match self {
            Self::Length => "600px",
            Self::Ratio => "16/9",
            Self::Resolution => "2dppx",
            Self::Number => "8",
            Self::Keyword => "a keyword",
        }
    }

    /// The number a value of this kind stands for.
    pub(crate) fn number_of(self, text: &str) -> Option<f64> {
        let value = js_trim(text).to_lowercase();
        match self {
            Self::Length => absolute_length(&value),
            Self::Ratio => ratio_of(&value),
            Self::Resolution => resolution_of(&value),
            Self::Number | Self::Keyword => number(&value).filter(|_| !value.is_empty()),
        }
    }
}

// `Number(text)`: the empty text is zero, anything else a decimal number or nothing.
fn number(text: &str) -> Option<f64> {
    let trimmed = js_trim(text);
    if trimmed.is_empty() {
        return Some(0.0);
    }

    // Rust reads `nan`, `inf` and `INFINITY`; JavaScript reads only `Infinity`.
    let is_foreign_word = trimmed.contains("nan") || trimmed.contains("inf");
    if is_foreign_word {
        return None;
    }

    trimmed.parse::<f64>().ok()
}

fn ratio_of(value: &str) -> Option<f64> {
    let mut parts = value.split('/');
    let top = parts.next().map_or(Some(0.0), number)?;
    let bottom = parts.next().map_or(Some(1.0), number)?;
    let ratio = top / bottom;
    Some(ratio).filter(|found| !found.is_nan())
}

fn resolution_of(value: &str) -> Option<f64> {
    let units = [
        ("dppx", 1.0),
        ("dpcm", 1.0 / DPCM),
        ("dpi", 1.0 / DPI),
        ("x", 1.0),
    ];
    let (digits, factor) = units
        .iter()
        .find_map(|(unit, factor)| value.strip_suffix(unit).map(|digits| (digits, *factor)))?;
    let is_plain = digits
        .chars()
        .all(|found| found.is_ascii_digit() || found == '.');
    let is_ending_in_digit = digits.ends_with(|found: char| found.is_ascii_digit());
    let is_number = is_plain && is_ending_in_digit;
    if !is_number {
        return None;
    }

    digits.parse::<f64>().ok().map(|found| found * factor)
}

/// What a feature reads from the environment.
pub(crate) enum Reading {
    Number(f64),
    Keyword(&'static str),
}

/// A media feature, by its lower-case name.
#[derive(Debug, Clone, Copy)]
pub(crate) struct Feature {
    pub(crate) name: &'static str,
    pub(crate) kind: Kind,
    read: fn(&Environment) -> Reading,
}

impl Feature {
    pub(crate) fn is_range(self) -> bool {
        self.kind != Kind::Keyword
    }

    pub(crate) fn read(self, environment: &Environment) -> Reading {
        (self.read)(environment)
    }

    pub(crate) fn named(name: &str) -> Option<Self> {
        let lower = name.to_lowercase();
        FEATURES
            .iter()
            .copied()
            .find(|feature| feature.name == lower)
    }
}

pub(crate) fn supported_features() -> String {
    FEATURES.map(|feature| feature.name).join(", ")
}

fn flag(is_on: bool, on: &'static str, off: &'static str) -> Reading {
    Reading::Keyword(if is_on { on } else { off })
}

macro_rules! features {
    ($($name:literal $kind:ident |$environment:ident| $read:expr;)*) => {
        [$({
            fn read($environment: &Environment) -> Reading {
                $read
            }
            Feature { name: $name, kind: Kind::$kind, read }
        }),*]
    };
}

const FEATURES: [Feature; FEATURE_COUNT] = features! {
    "width" Length |env| Reading::Number(env.width);
    "height" Length |env| Reading::Number(env.height);
    "aspect-ratio" Ratio |env| Reading::Number(env.width / env.height);
    "orientation" Keyword |env| flag(env.height >= env.width, "portrait", "landscape");
    "resolution" Resolution |env| Reading::Number(env.scale);
    "-webkit-device-pixel-ratio" Number |env| Reading::Number(env.scale);
    "color" Number |env| Reading::Number(f64::from(env.color_bits));
    "color-index" Number |_env| Reading::Number(0.0);
    "monochrome" Number |_env| Reading::Number(0.0);
    "color-gamut" Keyword |_env| Reading::Keyword("srgb");
    "prefers-color-scheme" Keyword |env| flag(env.is_dark, "dark", "light");
    "prefers-reduced-motion" Keyword |env| Reading::Keyword(env.motion.keyword());
    "prefers-contrast" Keyword |env| Reading::Keyword(env.contrast.keyword());
    "prefers-reduced-transparency" Keyword |env| Reading::Keyword(env.transparency.keyword());
    "forced-colors" Keyword |env| Reading::Keyword(env.forced_colors.keyword());
    "hover" Keyword |env| Reading::Keyword(env.hover.keyword());
    "any-hover" Keyword |env| Reading::Keyword(env.any_hover.keyword());
    "pointer" Keyword |env| Reading::Keyword(env.pointer.keyword());
    "any-pointer" Keyword |env| Reading::Keyword(env.any_pointer.keyword());
    "scripting" Keyword |env| Reading::Keyword(env.scripting.keyword());
    "update" Keyword |env| Reading::Keyword(env.update.keyword());
    "display-mode" Keyword |env| Reading::Keyword(env.display_mode.keyword());
};
