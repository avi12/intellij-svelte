//! `<position>`: a point of a box, in one to four words.

use crate::values::read::{length_percentage, LengthPercentage};

const CENTER: &str = "50%";
const START: &str = "0%";
const END: &str = "100%";

/// One of the two directions a position is measured in.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Axis {
    /// Left to right.
    Across,
    /// Top to bottom.
    Down,
}

impl Axis {
    // The keywords of the side it starts from, and of the one it ends at; a text runs left to right here.
    fn sides(self) -> ([&'static str; 2], [&'static str; 2]) {
        match self {
            Self::Across => (["left", "x-start"], ["right", "x-end"]),
            Self::Down => (["top", "y-start"], ["bottom", "y-end"]),
        }
    }

    fn is_start(self, word: &str) -> bool {
        self.sides().0.contains(&word)
    }

    fn is_end(self, word: &str) -> bool {
        self.sides().1.contains(&word)
    }

    fn is_side(self, word: &str) -> bool {
        self.is_start(word) || self.is_end(word)
    }
}

/// So far from the end of a box as all of these lengths are together.
pub(crate) fn from_end(offsets: &[&str]) -> Option<LengthPercentage> {
    // A zero with no unit is a number inside a calculation, not a length
    let taken: Vec<&str> = offsets
        .iter()
        .map(|offset| {
            let is_zero = *offset == "0";
            if is_zero {
                "0px"
            } else {
                offset
            }
        })
        .collect();
    length_percentage(&format!("calc({END} - {})", taken.join(" - ")))
}

fn share(text: &str) -> Option<LengthPercentage> {
    length_percentage(text)
}

/// Whether a word can be a part of a position.
pub(crate) fn is_position_word(word: &str) -> bool {
    let is_keyword = word == "center" || Axis::Across.is_side(word) || Axis::Down.is_side(word);
    is_keyword || length_percentage(word).is_some()
}

/// Where along one direction: a keyword, a length, or a side and how far from it.
pub(crate) fn along(axis: Axis, words: &[String]) -> Option<LengthPercentage> {
    match words {
        [] => share(CENTER),
        [word] if word == "center" => share(CENTER),
        [word] if axis.is_start(word) => share(START),
        [word] if axis.is_end(word) => share(END),
        [word] => length_percentage(word),
        [side, offset] if axis.is_start(side) => length_percentage(offset),
        [side, offset] if axis.is_end(side) => {
            length_percentage(offset)?;
            from_end(&[offset])
        }
        _ => None,
    }
}

// Two words, in either order when a keyword says which direction one is of.
fn pair(first: &String, second: &String) -> Option<[LengthPercentage; 2]> {
    let is_swapped = Axis::Down.is_side(first) || Axis::Across.is_side(second);
    let (across, down) = if is_swapped {
        (second, first)
    } else {
        (first, second)
    };
    Some([
        along(Axis::Across, std::slice::from_ref(across))?,
        along(Axis::Down, std::slice::from_ref(down))?,
    ])
}

// Three or four words: a side for each direction, each with how far from it.
fn from_sides(words: &[String]) -> Option<[LengthPercentage; 2]> {
    let is_offset = |word: &String| length_percentage(word).is_some();
    let split = if words.get(1).is_some_and(is_offset) {
        2
    } else {
        1
    };
    let (first, second) = words.split_at_checked(split)?;
    let is_down_first = first.first().is_some_and(|word| Axis::Down.is_side(word))
        || second
            .first()
            .is_some_and(|word| Axis::Across.is_side(word));
    let (across, down) = if is_down_first {
        (second, first)
    } else {
        (first, second)
    };
    Some([along(Axis::Across, across)?, along(Axis::Down, down)?])
}

/// A position of one to four words, as `[x, y]`, the center of the box where one is left out.
pub(crate) fn position(words: &[String]) -> Option<[LengthPercentage; 2]> {
    match words {
        [one] if Axis::Down.is_side(one) => Some([share(CENTER)?, along(Axis::Down, words)?]),
        [_] => Some([along(Axis::Across, words)?, share(CENTER)?]),
        [first, second] => pair(first, second),
        [_, _, _] | [_, _, _, _] => from_sides(words),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::values::value::split_value;

    const WIDTH: f64 = 200.0;
    const HEIGHT: f64 = 100.0;
    // Where each falls in a box of that size
    const PLACES: [(&str, [f64; 2]); 11] = [
        ("left", [0.0, 50.0]),
        ("bottom", [100.0, 100.0]),
        ("10px", [10.0, 50.0]),
        ("top right", [200.0, 0.0]),
        ("25% 10px", [50.0, 10.0]),
        ("center bottom", [100.0, 100.0]),
        ("right 10px bottom 5%", [190.0, 95.0]),
        ("bottom 5px left", [0.0, 95.0]),
        ("right 20px center", [180.0, 50.0]),
        ("calc(50% + 4px) 0", [104.0, 0.0]),
        ("right 0 bottom 0", [200.0, 100.0]),
    ];

    fn placed(text: &str) -> Option<[f64; 2]> {
        let [x, y] = position(&split_value(text))?;
        Some([x.pixels_of(WIDTH)?, y.pixels_of(HEIGHT)?])
    }

    #[test]
    fn reads_one_to_four_words() {
        for (written, expected) in PLACES {
            assert_eq!(placed(written), Some(expected), "{written}");
        }
    }

    #[test]
    fn refuses_two_words_of_one_direction() {
        for written in [
            "left right",
            "top bottom",
            "center 4px top",
            "left 1px right 2px",
            "red",
            "",
        ] {
            assert_eq!(placed(written), None, "{written}");
        }
    }
}
