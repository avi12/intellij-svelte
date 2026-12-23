//! An outline being drawn, one command after another, as the host reads it: every point absolute,
//! every curve with its own control points.

use crate::javascript::object::WireValue;
use crate::values::read::{length_percentage, LengthPercentage};
use crate::values::translate::shapes::{measured, object, text, Entries};

const FULL: f64 = 100.0;
const TWICE_FULL: f64 = 200.0;
const CLOSE_ENOUGH: f64 = 0.000_1;

/// A place along one side of a box: so many px and so many percent of it.
#[derive(Debug, Clone, Copy, Default, PartialEq)]
pub(crate) struct Coordinate {
    pixels: f64,
    percent: f64,
}

/// A point of a box.
pub(crate) type Place = [Coordinate; 2];

impl Coordinate {
    pub(crate) fn pixels(pixels: f64) -> Self {
        Self {
            pixels,
            percent: 0.0,
        }
    }

    /// Reads a length, a percentage or a sum of both.
    pub(crate) fn read(word: &str) -> Option<Self> {
        Self::from_length(&length_percentage(word)?)
    }

    /// The same of what is read already.
    pub(crate) fn from_length(length: &LengthPercentage) -> Option<Self> {
        let pixels = length.pixels_of(0.0)?;
        let percent = (length.pixels_of(FULL)? - pixels) / FULL;
        let is_straight =
            (length.pixels_of(TWICE_FULL)? - pixels - percent * TWICE_FULL).abs() < CLOSE_ENOUGH;
        is_straight.then_some(Self {
            pixels,
            percent: percent * FULL,
        })
    }

    pub(crate) fn plus(self, other: Self) -> Self {
        Self {
            pixels: self.pixels + other.pixels,
            percent: self.percent + other.percent,
        }
    }

    // The same distance on the other side of `center`.
    fn mirrored(self, center: Self) -> Self {
        Self {
            pixels: 2.0 * center.pixels - self.pixels,
            percent: 2.0 * center.percent - self.percent,
        }
    }

    fn to_wire(self) -> Option<WireValue> {
        let is_length = self.percent == 0.0;
        if is_length {
            return measured(&format!("{}px", self.pixels));
        }

        let is_share = self.pixels == 0.0;
        if is_share {
            return measured(&format!("{}%", self.percent));
        }

        measured(&format!("calc({}% + {}px)", self.percent, self.pixels))
    }
}

/// The place `by` from another.
pub(crate) fn moved([x, y]: Place, [across, down]: Place) -> Place {
    [x.plus(across), y.plus(down)]
}

fn mirrored([x, y]: Place, [center_x, center_y]: Place) -> Place {
    [x.mirrored(center_x), y.mirrored(center_y)]
}

fn point([x, y]: Place) -> Option<WireValue> {
    Some(object(vec![("x", x.to_wire()?), ("y", y.to_wire()?)]))
}

/// A part of an ellipse, as SVG and `shape()` say it.
#[derive(Debug, Clone, Copy)]
pub(crate) struct Arc {
    pub(crate) radii: Place,
    pub(crate) rotation: f64,
    pub(crate) is_large: bool,
    pub(crate) is_clockwise: bool,
}

/// The commands drawn so far, and what the next relative or smooth one starts from.
#[derive(Default)]
pub(crate) struct Pen {
    commands: Vec<WireValue>,
    start: Place,
    pub(crate) place: Place,
    cubic: Option<Place>,
    quadratic: Option<Place>,
}

impl Pen {
    fn command(&mut self, name: &str, to: Place, more: Entries) -> Option<()> {
        let mut entries = vec![("op", text(name)), ("to", point(to)?)];
        entries.extend(more);
        self.commands.push(object(entries));
        self.place = to;
        self.cubic = None;
        self.quadratic = None;
        Some(())
    }

    pub(crate) fn move_to(&mut self, to: Place) -> Option<()> {
        self.start = to;
        self.command("move", to, Vec::new())
    }

    pub(crate) fn line_to(&mut self, to: Place) -> Option<()> {
        self.command("line", to, Vec::new())
    }

    pub(crate) fn cubic_to(&mut self, controls: [Place; 2], to: Place) -> Option<()> {
        let [first, second] = controls;
        let controls = WireValue::Array(vec![point(first)?, point(second)?]);
        self.command("cubic", to, vec![("controls", controls)])?;
        self.cubic = Some(second);
        Some(())
    }

    pub(crate) fn quadratic_to(&mut self, control: Place, to: Place) -> Option<()> {
        let controls = WireValue::Array(vec![point(control)?]);
        self.command("quadratic", to, vec![("controls", controls)])?;
        self.quadratic = Some(control);
        Some(())
    }

    /// A curve that goes on in the direction the one before it ended in.
    pub(crate) fn smooth_cubic_to(&mut self, second: Place, to: Place) -> Option<()> {
        let first = self
            .cubic
            .map_or(self.place, |control| mirrored(control, self.place));
        self.cubic_to([first, second], to)
    }

    /// The same with one control point, which is then the mirrored one.
    pub(crate) fn smooth_quadratic_to(&mut self, to: Place) -> Option<()> {
        let control = self
            .quadratic
            .map_or(self.place, |control| mirrored(control, self.place));
        self.quadratic_to(control, to)
    }

    pub(crate) fn arc_to(&mut self, arc: Arc, to: Place) -> Option<()> {
        let more = vec![
            ("radii", point(arc.radii)?),
            ("rotation", WireValue::Number(arc.rotation)),
            ("isLarge", WireValue::Bool(arc.is_large)),
            ("isClockwise", WireValue::Bool(arc.is_clockwise)),
        ];
        self.command("arc", to, more)
    }

    pub(crate) fn close(&mut self) {
        self.commands.push(object(vec![("op", text("close"))]));
        self.place = self.start;
        self.cubic = None;
        self.quadratic = None;
    }

    /// The commands, `None` when nothing was drawn.
    pub(crate) fn finish(self) -> Option<WireValue> {
        (!self.commands.is_empty()).then_some(WireValue::Array(self.commands))
    }
}
