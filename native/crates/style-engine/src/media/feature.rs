//! The media features the engine answers, and how each one's values are read.

use crate::environment::Environment;
use crate::javascript::number::js_trim;
use crate::values::evaluate_value;
use crate::values::units::{absolute_length, resolve_units, Extent, Units};

const DPI: f64 = 96.0;
const DPCM: f64 = 37.795_275_59;
const FEATURE_COUNT: usize = 35;
// Any two sides tell a length that is measured from one that is not.
const ANY_SIDE: f64 = 100.0;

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

    /// The number a value of this kind stands for, `calc()` and its kin worked out.
    pub(crate) fn number_of(self, text: &str) -> Option<f64> {
        let has_call = text.contains('(');
        if has_call {
            // What a surface or a container measures is not known where the query is read.
            let is_measured = !is_same_everywhere(text);
            let worked_out = evaluate_value(&resolve_units(text, &Units::default()), false);
            let is_left = is_measured || worked_out.contains('(');
            return if is_left {
                None
            } else {
                self.number_of(&worked_out)
            };
        }

        let value = js_trim(text).to_lowercase();
        match self {
            Self::Length => absolute_length(&value),
            Self::Ratio => ratio_of(&value),
            Self::Resolution => resolution_of(&value),
            Self::Number | Self::Keyword => number(&value).filter(|_| !value.is_empty()),
        }
    }

    /// [`Kind::number_of`] with relative lengths counted in the units of an element.
    pub(crate) fn number_with(self, text: &str, units: &Units) -> Option<f64> {
        self.number_of(&evaluate_value(&resolve_units(text, units), false))
    }
}

// Whether a value is the same whatever the size of the surface or the container is.
fn is_same_everywhere(text: &str) -> bool {
    let sized = |side: f64| {
        let units = Units {
            viewport: Extent {
                width: side,
                height: side,
            },
            ..Units::default()
        };
        resolve_units(text, &units)
    };
    sized(ANY_SIDE) == sized(ANY_SIDE + ANY_SIDE)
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
    /// The keywords it can be compared with; empty for a number.
    pub(crate) words: &'static [&'static str],
    read: fn(&Environment) -> Reading,
}

impl Feature {
    pub(crate) fn is_range(self) -> bool {
        self.kind != Kind::Keyword
    }

    /// Whether a container must be sized along its width to answer it.
    pub(crate) fn reads_width(self) -> bool {
        matches!(self.name, "width" | "aspect-ratio" | "orientation")
    }

    /// Whether a container must be sized along its height to answer it.
    pub(crate) fn reads_height(self) -> bool {
        matches!(self.name, "height" | "aspect-ratio" | "orientation")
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
    ($($name:literal $kind:ident $words:tt |$environment:ident| $read:expr;)*) => {
        [$({
            fn read($environment: &Environment) -> Reading {
                $read
            }
            Feature { name: $name, kind: Kind::$kind, words: &$words, read }
        }),*]
    };
}

const FEATURES: [Feature; FEATURE_COUNT] = features! {
    "width" Length [] |env| Reading::Number(env.width);
    "height" Length [] |env| Reading::Number(env.height);
    "aspect-ratio" Ratio [] |env| Reading::Number(env.width / env.height);
    "orientation" Keyword ["portrait", "landscape"] |env| flag(env.height >= env.width, "portrait", "landscape");
    "device-width" Length [] |env| Reading::Number(env.screen_width);
    "device-height" Length [] |env| Reading::Number(env.screen_height);
    "device-aspect-ratio" Ratio [] |env| Reading::Number(env.screen_width / env.screen_height);
    "resolution" Resolution [] |env| Reading::Number(env.scale);
    "-webkit-device-pixel-ratio" Number [] |env| Reading::Number(env.scale);
    "-webkit-transform-3d" Number [] |_env| Reading::Number(0.0);
    "color" Number [] |env| Reading::Number(f64::from(env.color_bits));
    "color-index" Number [] |_env| Reading::Number(0.0);
    "monochrome" Number [] |_env| Reading::Number(0.0);
    "grid" Number [] |_env| Reading::Number(0.0);
    "horizontal-viewport-segments" Number [] |_env| Reading::Number(1.0);
    "vertical-viewport-segments" Number [] |_env| Reading::Number(1.0);
    // Java paints every color in sRGB, whatever the screen can show.
    "color-gamut" Keyword ["srgb", "p3", "rec2020"] |_env| Reading::Keyword("srgb");
    "dynamic-range" Keyword ["standard", "high"] |_env| Reading::Keyword("standard");
    "video-dynamic-range" Keyword ["standard", "high"] |_env| Reading::Keyword("standard");
    "device-posture" Keyword ["continuous", "folded"] |_env| Reading::Keyword("continuous");
    // What does not fit a surface is cut off, unless a scroll pane holds it.
    "overflow-block" Keyword ["none", "scroll", "paged"] |_env| Reading::Keyword("none");
    "overflow-inline" Keyword ["none", "scroll"] |_env| Reading::Keyword("none");
    "prefers-color-scheme" Keyword ["light", "dark"] |env| flag(env.is_dark, "dark", "light");
    "prefers-reduced-motion" Keyword ["no-preference", "reduce"] |env| Reading::Keyword(env.motion.keyword());
    "prefers-contrast" Keyword ["no-preference", "more", "less", "custom"] |env| Reading::Keyword(env.contrast.keyword());
    "prefers-reduced-transparency" Keyword ["no-preference", "reduce"] |env| Reading::Keyword(env.transparency.keyword());
    "forced-colors" Keyword ["none", "active"] |env| Reading::Keyword(env.forced_colors.keyword());
    "inverted-colors" Keyword ["none", "inverted"] |env| Reading::Keyword(env.inverted_colors.keyword());
    "hover" Keyword ["none", "hover"] |env| Reading::Keyword(env.hover.keyword());
    "any-hover" Keyword ["none", "hover"] |env| Reading::Keyword(env.any_hover.keyword());
    "pointer" Keyword ["none", "coarse", "fine"] |env| Reading::Keyword(env.pointer.keyword());
    "any-pointer" Keyword ["none", "coarse", "fine"] |env| Reading::Keyword(env.any_pointer.keyword());
    "scripting" Keyword ["none", "initial-only", "enabled"] |env| Reading::Keyword(env.scripting.keyword());
    "update" Keyword ["none", "slow", "fast"] |env| Reading::Keyword(env.update.keyword());
    "display-mode" Keyword ["fullscreen", "standalone", "minimal-ui", "browser", "picture-in-picture", "window-controls-overlay", "tabbed"] |env| Reading::Keyword(env.display_mode.keyword());
};
