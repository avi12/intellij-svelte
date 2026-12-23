//! The path data of SVG, which `path()` takes: `M 0 0 h 10 v 10 z`.

use crate::values::translate::shapes::outline::{moved, Arc, Coordinate, Pen, Place};

/// Reads numbers off path data, which may stand without a space between them: `1-2.5.5`.
struct Reader<'text> {
    rest: &'text str,
}

fn number_length(text: &str) -> usize {
    let (mut end, mut has_digit, mut has_point, mut has_exponent) = (0, false, false, false);
    let bytes = text.as_bytes();
    while let Some(byte) = bytes.get(end) {
        let before = end.checked_sub(1).and_then(|i_before| bytes.get(i_before));
        let is_after_exponent = matches!(before, Some(b'e' | b'E'));
        let is_sign = matches!(byte, b'-' | b'+') && (end == 0 || is_after_exponent);
        let is_point = *byte == b'.' && !has_point && !has_exponent;
        let is_exponent = matches!(byte, b'e' | b'E') && has_digit && !has_exponent;
        let is_part = byte.is_ascii_digit() || is_sign || is_point || is_exponent;
        if !is_part {
            break;
        }

        has_digit |= byte.is_ascii_digit();
        has_point |= is_point;
        has_exponent |= is_exponent;
        end += 1;
    }

    if has_digit {
        end
    } else {
        0
    }
}

impl Reader<'_> {
    fn skip(&mut self) {
        self.rest = self
            .rest
            .trim_start_matches(|character: char| character.is_whitespace() || character == ',');
    }

    fn command(&mut self) -> Option<char> {
        self.skip();
        let found = self.rest.chars().next().filter(char::is_ascii_alphabetic)?;
        self.rest = self.rest.get(1..)?;
        Some(found)
    }

    fn number(&mut self) -> Option<f64> {
        self.skip();
        let length = number_length(self.rest);
        let (number, rest) = self.rest.split_at_checked(length)?;
        self.rest = rest;
        number.parse().ok()
    }

    // A flag is one digit and needs no space after it
    fn flag(&mut self) -> Option<bool> {
        self.skip();
        let is_set = match self.rest.as_bytes().first()? {
            b'0' => false,
            b'1' => true,
            _ => return None,
        };
        self.rest = self.rest.get(1..)?;
        Some(is_set)
    }

    fn has_number(&mut self) -> bool {
        self.skip();
        number_length(self.rest) > 0
    }

    fn place(&mut self, from: Place) -> Option<Place> {
        let (x, y) = (self.number()?, self.number()?);
        Some(moved(from, [Coordinate::pixels(x), Coordinate::pixels(y)]))
    }

    fn arc(&mut self) -> Option<Arc> {
        let (across, down) = (self.number()?.abs(), self.number()?.abs());
        Some(Arc {
            radii: [Coordinate::pixels(across), Coordinate::pixels(down)],
            rotation: self.number()?,
            is_large: self.flag()?,
            is_clockwise: self.flag()?,
        })
    }

    // One command's numbers; `from` is what they are measured from.
    fn draw(&mut self, command: char, from: Place, pen: &mut Pen) -> Option<()> {
        let [start_x, start_y] = from;
        let [at_x, at_y] = pen.place;
        match command {
            'm' => {
                let to = self.place(from)?;
                pen.move_to(to)
            }
            'l' => {
                let to = self.place(from)?;
                pen.line_to(to)
            }
            'h' => {
                let x = start_x.plus(Coordinate::pixels(self.number()?));
                pen.line_to([x, at_y])
            }
            'v' => {
                let y = start_y.plus(Coordinate::pixels(self.number()?));
                pen.line_to([at_x, y])
            }
            'c' => {
                let controls = [self.place(from)?, self.place(from)?];
                pen.cubic_to(controls, self.place(from)?)
            }
            's' => {
                let second = self.place(from)?;
                pen.smooth_cubic_to(second, self.place(from)?)
            }
            'q' => {
                let control = self.place(from)?;
                pen.quadratic_to(control, self.place(from)?)
            }
            't' => {
                let to = self.place(from)?;
                pen.smooth_quadratic_to(to)
            }
            'a' => {
                let arc = self.arc()?;
                pen.arc_to(arc, self.place(from)?)
            }
            _ => None,
        }
    }
}

/// Draws path data, `None` when it is not some.
pub(crate) fn draw(data: &str) -> Option<Pen> {
    let mut reader = Reader { rest: data };
    let mut pen = Pen::default();
    let mut is_started = false;
    while let Some(command) = reader.command() {
        let mut name = command.to_ascii_lowercase();
        let is_first_move = name == 'm';
        let is_out_of_place = !is_started && !is_first_move;
        if is_out_of_place {
            return None;
        }

        is_started = true;
        let is_close = name == 'z';
        if is_close {
            pen.close();
            continue;
        }

        // The numbers after a command repeat it; after a move they draw lines
        loop {
            let from = if command.is_ascii_lowercase() {
                pen.place
            } else {
                Place::default()
            };
            reader.draw(name, from, &mut pen)?;
            let is_move = name == 'm';
            if is_move {
                name = 'l';
            }

            if !reader.has_number() {
                break;
            }
        }
    }

    reader.skip();
    (is_started && reader.rest.is_empty()).then_some(pen)
}
