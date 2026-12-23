//! The commands of `shape()`: a path in the words and units of CSS, which grows with its box.

use crate::values::evaluate::top_level_arguments;
use crate::values::read::angle;
use crate::values::translate::boxes::corners::words_and_slashes;
use crate::values::translate::position::{along, position, Axis};
use crate::values::translate::shapes::outline::{moved, Arc, Coordinate, Pen, Place};

const TOWARD: &str = "to";

// `to <position>` is a point of the box, `by <x> <y>` one from where the pen is.
fn end(way: &str, words: &[String], pen: &Pen) -> Option<Place> {
    let is_absolute = way == TOWARD;
    if is_absolute {
        return absolute(words);
    }

    Some(moved(pen.place, pair(words)?))
}

fn pair(words: &[String]) -> Option<Place> {
    let [x, y] = words else {
        return None;
    };
    Some([Coordinate::read(x)?, Coordinate::read(y)?])
}

fn absolute(words: &[String]) -> Option<Place> {
    let [x, y] = position(words)?;
    Some([Coordinate::from_length(&x)?, Coordinate::from_length(&y)?])
}

// `10px 20px from end`: a control point, measured from the box, the start or the end of the curve.
fn control(words: &[String], way: &str, start: Place, end: Place) -> Option<Place> {
    let i_from = words.iter().position(|word| word == "from");
    let is_absolute = way == TOWARD;
    let Some(i_from) = i_from else {
        if is_absolute {
            return absolute(words);
        }

        return Some(moved(start, pair(words)?));
    };
    let offset = pair(words.get(..i_from)?)?;
    match words.get(i_from + 1..)? {
        [name] if name == "start" => Some(moved(start, offset)),
        [name] if name == "end" => Some(moved(end, offset)),
        [name] if name == "origin" => Some(offset),
        _ => None,
    }
}

// The words before and after `with`, or before and after `of`.
fn halves<'words>(words: &'words [String], mark: &str) -> (&'words [String], &'words [String]) {
    let i_mark = words.iter().position(|word| word == mark);
    let split = i_mark.and_then(|i_mark| Some((words.get(..i_mark)?, words.get(i_mark + 1..)?)));
    split.unwrap_or((words, &[]))
}

fn curve(way: &str, words: &[String], pen: &mut Pen) -> Option<()> {
    let (target, controls) = halves(words, "with");
    let start = pen.place;
    let to = end(way, target, pen)?;
    let (first, second) = halves(controls, "/");
    let first = control(first, way, start, to)?;
    if second.is_empty() {
        return pen.quadratic_to(first, to);
    }

    pen.cubic_to([first, control(second, way, start, to)?], to)
}

fn smooth(way: &str, words: &[String], pen: &mut Pen) -> Option<()> {
    let (target, second) = halves(words, "with");
    let start = pen.place;
    let to = end(way, target, pen)?;
    if second.is_empty() {
        return pen.smooth_quadratic_to(to);
    }

    pen.smooth_cubic_to(control(second, way, start, to)?, to)
}

fn arc(way: &str, words: &[String], pen: &mut Pen) -> Option<()> {
    let (target, how) = halves(words, "of");
    let to = end(way, target, pen)?;
    let mut radii = Vec::new();
    let mut found = Arc {
        radii: Place::default(),
        rotation: 0.0,
        is_large: false,
        is_clockwise: false,
    };
    let mut is_angle = false;
    for word in how {
        if is_angle {
            found.rotation = angle(word)?;
            is_angle = false;
            continue;
        }

        match word.as_str() {
            "cw" => found.is_clockwise = true,
            "ccw" => found.is_clockwise = false,
            "large" => found.is_large = true,
            "small" => found.is_large = false,
            "rotate" => is_angle = true,
            length => radii.push(Coordinate::read(length)?),
        }
    }

    found.radii = match radii.as_slice() {
        [both] => [*both, *both],
        [across, down] => [*across, *down],
        _ => return None,
    };
    pen.arc_to(found, to)
}

fn straight(axis: Axis, way: &str, words: &[String], pen: &mut Pen) -> Option<()> {
    let [x, y] = pen.place;
    let is_absolute = way == TOWARD;
    let read = |from: Coordinate| {
        if is_absolute {
            return Coordinate::from_length(&along(axis, words)?);
        }

        let [distance] = words else {
            return None;
        };
        Some(from.plus(Coordinate::read(distance)?))
    };
    let to = match axis {
        Axis::Across => [read(x)?, y],
        Axis::Down => [x, read(y)?],
    };
    pen.line_to(to)
}

fn command(item: &str, pen: &mut Pen) -> Option<()> {
    let words = words_and_slashes(item);
    let [name, rest @ ..] = words.as_slice() else {
        return None;
    };
    let is_close = name == "close" && rest.is_empty();
    if is_close {
        pen.close();
        return Some(());
    }

    let [way, words @ ..] = rest else {
        return None;
    };
    let is_way = way == TOWARD || way == "by";
    let is_complete = is_way && !words.is_empty();
    if !is_complete {
        return None;
    }

    match name.as_str() {
        "move" => pen.move_to(end(way, words, pen)?),
        "line" => pen.line_to(end(way, words, pen)?),
        "hline" => straight(Axis::Across, way, words, pen),
        "vline" => straight(Axis::Down, way, words, pen),
        "curve" => curve(way, words, pen),
        "smooth" => smooth(way, words, pen),
        "arc" => arc(way, words, pen),
        _ => None,
    }
}

/// Draws what is in `shape(...)`, less a fill rule: `from 0 0, line to 100% 0, close`.
pub(crate) fn draw(inner: &str) -> Option<Pen> {
    let items = top_level_arguments(inner);
    let [first, commands @ ..] = items.as_slice() else {
        return None;
    };
    let words = words_and_slashes(first);
    let [from, start @ ..] = words.as_slice() else {
        return None;
    };
    let is_drawn = from == "from" && !commands.is_empty();
    if !is_drawn {
        return None;
    }

    let mut pen = Pen::default();
    pen.move_to(absolute(start)?)?;
    for item in commands {
        command(item, &mut pen)?;
    }

    Some(pen)
}
