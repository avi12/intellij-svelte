//! What the functions of an element's values read besides the element: the theme, the screen and
//! who the element is.

use crate::cascade::Input;
use crate::environment::Environment;
use crate::javascript::object::{JsObject, WireValue};
use crate::selectors::parts::Part;
use crate::values::keys::wire;
use crate::values::units::{FontUnits, Units};
use crate::values::{takes_color, text_of, Context, Draws, Palette};

/// The element and the environment its values are worked out in.
#[derive(Debug, Clone, Copy)]
pub(crate) struct Surroundings<'a> {
    environment: &'a Environment,
    element: u32,
    tag: &'a str,
    part: Option<Part>,
}

impl<'a> Surroundings<'a> {
    pub(crate) fn around(input: &Input<'a>) -> Self {
        Self {
            environment: input.environment,
            element: input.container_id,
            tag: input.tree.tag(input.id).unwrap_or_default(),
            part: None,
        }
    }

    /// The same for a part of the element.
    pub(crate) fn on(self, part: Option<Part>) -> Self {
        Self { part, ..self }
    }

    /// The font of a style, but for its size.
    pub(crate) fn font_units(&self, style: Option<&JsObject>, font_size: f64) -> FontUnits {
        let value = |key: &str| style.and_then(|style| style.get(key));
        let number = |key: &str| match value(key) {
            Some(WireValue::Number(number)) => Some(*number),
            _ => None,
        };
        let family = match value(wire::FONT_FAMILY) {
            Some(WireValue::Text(family)) => Some(family.as_str()),
            _ => None,
        };
        let ratio = number(wire::LINE_HEIGHT_RATIO);
        FontUnits {
            measures: self.environment.fonts.measures(family),
            line_height: number(wire::LINE_HEIGHT).or(ratio.map(|ratio| ratio * font_size)),
        }
    }

    /// What a value of `property` is worked out with; `current` is the element's text color.
    pub(crate) fn context<'own>(
        &self,
        property: &'own str,
        units: &'own Units,
        current: Option<&'own str>,
    ) -> Context<'own>
    where
        'a: 'own,
    {
        let environment = self.environment;
        Context {
            is_dark: environment.is_dark,
            units: Some(units),
            device_pixel: 1.0 / environment.scale,
            palette: takes_color(property).then_some(Palette {
                current,
                text: text_of(self.tag),
                system: &environment.system_colors,
            }),
            draws: Draws {
                seed: environment.random_seed,
                element: self.element,
                part: self.part.map_or("", Part::name),
                property,
                ..Draws::default()
            },
            ..Context::default()
        }
    }
}
