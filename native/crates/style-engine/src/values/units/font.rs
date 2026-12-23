//! What the font units read besides the font's size: how large its small letters, its digits and
//! its lines are.

use std::collections::HashMap;

use serde::Deserialize;

/// How large the parts of a font are, as shares of its size.
#[derive(Debug, Clone, Copy, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct FontMeasures {
    /// The height of `x`, for `ex`.
    pub ex_height: f64,
    /// The width of `0`, for `ch`.
    pub zero_width: f64,
    /// The height of a capital, for `cap`.
    pub cap_height: f64,
    /// The width of an ideograph, for `ic`.
    pub ideograph_width: f64,
    /// The height of a line where `line-height` is `normal`, for `lh`.
    pub line_height: f64,
}

// What CSS says to take where a font is not measured, and the usual capital and line.
const HALF_EM: f64 = 0.5;
const CAPITAL_EM: f64 = 0.7;
const LINE_EM: f64 = 1.2;

impl Default for FontMeasures {
    fn default() -> Self {
        Self {
            ex_height: HALF_EM,
            zero_width: HALF_EM,
            cap_height: CAPITAL_EM,
            ideograph_width: 1.0,
            line_height: LINE_EM,
        }
    }
}

/// The IDE's fonts as the host measured them, by family; the UI's own under the empty name.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct Fonts(HashMap<String, FontMeasures>);

impl Fonts {
    /// Takes the host's report.
    pub fn new(reported: HashMap<String, FontMeasures>) -> Self {
        Self(reported)
    }

    /// The measures of a family, those of the UI's own font for one that was not measured.
    pub fn measures(&self, family: Option<&str>) -> FontMeasures {
        family
            .and_then(|family| self.0.get(family))
            .or_else(|| self.0.get(""))
            .copied()
            .unwrap_or_default()
    }
}

/// The font of an element, but for its size.
#[derive(Debug, Clone, Copy, Default, PartialEq)]
pub struct FontUnits {
    /// How large its parts are.
    pub measures: FontMeasures,
    /// The height of a line in px, `None` for `normal`.
    pub line_height: Option<f64>,
}

impl FontUnits {
    /// How many px one of `unit` is in this font at `size`, `None` for a unit of something else.
    pub(crate) fn pixels(&self, unit: &str, size: f64) -> Option<f64> {
        let measures = &self.measures;
        let share = match unit {
            "em" => 1.0,
            "ex" => measures.ex_height,
            "ch" => measures.zero_width,
            "cap" => measures.cap_height,
            "ic" => measures.ideograph_width,
            "lh" => {
                return Some(self.line_height.unwrap_or(measures.line_height * size));
            }
            _ => return None,
        };
        Some(share * size)
    }
}
