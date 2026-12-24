//! What the values of an element read of its own style: the font its relative units are of, and the
//! text color. Both may be set anywhere in its rules, so they are found before the rest is applied.

use crate::cascade::apply::{Application, Run, CUSTOM_PREFIX};
use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire::{COLOR, DIRECTION, FONT_SIZE};
use crate::values::properties::table::cascade::ALL;
use crate::values::units::Units;

const RIGHT_TO_LEFT: &str = "rtl";

const CURRENT_COLOR: &[u8] = b"currentcolor";
/// The functions that may write a color, or its name, into a value.
const WRITERS: [&str; 3] = ["var(", "if(", "--"];
// What `em` in every other declaration reads (an `em` in them is the parent's font size).
const FONT_SIZING: [&str; 2] = ["font-size", "font"];
const LINE_HEIGHT: &str = "line-height";
// What the font units read of an element's own declarations.
const FONT_SHAPING: [&str; 5] = ["font-size", "font", "font-family", LINE_HEIGHT, ALL];

fn may_name_current_color(value: &str) -> bool {
    let is_named = || {
        value
            .as_bytes()
            .windows(CURRENT_COLOR.len())
            .any(|part| part.eq_ignore_ascii_case(CURRENT_COLOR))
    };
    WRITERS.iter().any(|name| value.contains(name)) || is_named()
}

fn is_colored(property: &str) -> bool {
    matches!(property, COLOR | ALL)
}

fn is_font_shaping(property: &str) -> bool {
    FONT_SHAPING.contains(&property)
}

/// The text color a style sets or takes from above, `None` for the theme's own.
pub(crate) fn text_color(wire: &JsObject) -> Option<String> {
    match wire.get(COLOR) {
        Some(WireValue::Text(color)) => Some(color.clone()),
        _ => None,
    }
}

impl Application<'_> {
    /// What the relative units of a property stand for: a font is sized by the one above it.
    pub(crate) fn units_for(&self, property: &str) -> Units {
        let is_line = property == LINE_HEIGHT;
        let is_size = FONT_SIZING.contains(&property);
        let mut units = self.units;
        let is_of_parent = is_line || is_size;
        if is_of_parent {
            units.font = self.inherited_font;
        }

        if is_size {
            units.font_size = self.inherited_font_size;
        }

        units
    }

    /// What `currentcolor` stands for: in `color` itself it is the color above.
    pub(crate) fn color_for(&self, property: &str, run: &Run<'_, '_>) -> Option<String> {
        let is_color = property == COLOR;
        if is_color {
            text_color(&run.heritage.start())
        } else {
            self.current_color.clone()
        }
    }

    // The style the custom properties and the wanted declarations alone come to. Nothing else of
    // it is kept: the real run applies them again, and names their problems.
    fn rehearsed(
        &mut self,
        run: &Run<'_, '_>,
        start: &JsObject,
        is_wanted: fn(&str) -> bool,
    ) -> Option<JsObject> {
        let properties = || {
            run.own
                .iter()
                .map(|found| found.declaration.property.as_str())
        };
        if !properties().any(is_wanted) {
            return None;
        }

        let (custom, problems) = (self.custom.clone(), self.problems.len());
        let mut scratch = start.clone();
        for is_custom_turn in [true, false] {
            for (i_found, property) in properties().enumerate() {
                let is_custom = property.starts_with(CUSTOM_PREFIX);
                let is_turn = is_custom == is_custom_turn && (is_custom || is_wanted(property));
                if is_turn {
                    self.apply_one(run, i_found, &mut scratch);
                }
            }

            if let Some(animated) = self.animated {
                self.custom.extend(animated.clone());
            }
        }

        self.custom = custom;
        self.problems.truncate(problems);
        Some(scratch)
    }

    /// Finds the font the relative units read, wherever the rules set it.
    pub(crate) fn rehearse_font(&mut self, run: &Run<'_, '_>, start: &JsObject) {
        let Some(style) = self.rehearsed(run, start, is_font_shaping) else {
            return;
        };

        if let Some(WireValue::Number(size)) = style.get(FONT_SIZE) {
            self.units.font_size = *size;
        }

        self.units.font = self
            .surroundings
            .font_units(Some(&style), self.units.font_size);
        let is_root = run.part.is_none() && self.custom_above.is_none();
        if is_root {
            self.units.root_font_size = self.units.font_size;
            self.units.root_font = self.units.font;
        }
    }

    /// Finds which way the text runs, for the declarations that name a side by it.
    pub(crate) fn rehearse_direction(&mut self, run: &Run<'_, '_>, start: &JsObject) {
        let is_turned = |style: &JsObject| matches!(style.get(DIRECTION), Some(WireValue::Text(way)) if way == RIGHT_TO_LEFT);
        self.is_right_to_left = self
            .rehearsed(run, start, |property| property == DIRECTION)
            .map_or_else(|| is_turned(start), |style| is_turned(&style));
    }

    /// Finds what `color` comes to, for the declarations that name `currentcolor`.
    pub(crate) fn rehearse_color(&mut self, run: &Run<'_, '_>, start: &JsObject) {
        self.current_color = text_color(start);
        let is_asked = run
            .own
            .iter()
            .any(|found| may_name_current_color(&found.declaration.value));
        if !is_asked {
            return;
        }

        if let Some(style) = self.rehearsed(run, start, is_colored) {
            self.current_color = text_color(&style);
        }
    }
}
