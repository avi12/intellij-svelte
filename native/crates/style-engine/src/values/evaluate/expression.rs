//! `calc()` arithmetic over quantities with units.

use crate::javascript::number::format_number;
use crate::javascript::number::js_round;
use crate::javascript::number::parse_float;
use crate::values::evaluate::PIXEL_UNIT;
use crate::values::evaluate::PRECISION;

pub(crate) struct Quantity {
    pub(crate) amount: f64,
    pub(crate) unit: String,
}

struct ExpressionReader<'text> {
    bytes: &'text [u8],
    text: &'text str,
    cursor: usize,
}

impl ExpressionReader<'_> {
    fn read(mut self) -> Option<Quantity> {
        let result = self.sum()?;
        self.skip();
        (self.cursor >= self.bytes.len()).then_some(result)
    }

    fn skip(&mut self) {
        let spaces = self.bytes.get(self.cursor..).map_or(0, |rest| {
            rest.iter().take_while(|byte| **byte == b' ').count()
        });
        self.cursor += spaces;
    }

    fn peek(&mut self) -> Option<u8> {
        self.skip();
        self.bytes.get(self.cursor).copied()
    }

    fn digits(&self, from: usize) -> usize {
        let mut end = from;
        while self.bytes.get(end).is_some_and(u8::is_ascii_digit) {
            end += 1;
        }

        end
    }

    // `-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?` then `[a-z%]*`: where the number ends and where the unit does.
    fn number_token(&self) -> Option<(usize, usize)> {
        let mut end = self.cursor;
        let is_signed = self.bytes.get(end) == Some(&b'-');
        if is_signed {
            end += 1;
        }

        let whole_end = self.digits(end);
        let has_whole = whole_end > end;
        if has_whole {
            end = whole_end;
            let has_point = self.bytes.get(end) == Some(&b'.');
            if has_point {
                end = self.digits(end + 1);
            }
        } else {
            let fraction_end = self.digits(end + 1);
            let is_fraction = self.bytes.get(end) == Some(&b'.') && fraction_end > end + 1;
            if !is_fraction {
                return None;
            }

            end = fraction_end;
        }

        if matches!(self.bytes.get(end), Some(b'e' | b'E')) {
            let mut exponent = end + 1;
            if matches!(self.bytes.get(exponent), Some(b'+' | b'-')) {
                exponent += 1;
            }

            let exponent_end = self.digits(exponent);
            let has_exponent = exponent_end > exponent;
            if has_exponent {
                end = exponent_end;
            }
        }

        let mut unit_end = end;
        while self
            .bytes
            .get(unit_end)
            .is_some_and(|byte| byte.is_ascii_alphabetic() || *byte == b'%')
        {
            unit_end += 1;
        }

        Some((end, unit_end))
    }

    fn factor(&mut self) -> Option<Quantity> {
        let is_call = self.peek() == Some(b'(');
        if is_call {
            self.cursor += 1;
            let inner = self.sum()?;
            self.skip();
            self.cursor += 1;
            return Some(inner);
        }

        let (number_end, unit_end) = self.number_token()?;
        let number = self.text.get(self.cursor..number_end)?;
        let unit = self.text.get(number_end..unit_end)?.to_ascii_lowercase();
        self.cursor = unit_end;
        let is_known = unit.is_empty() || unit == PIXEL_UNIT;
        is_known.then(|| Quantity {
            amount: parse_float(number),
            unit,
        })
    }

    fn product(&mut self) -> Option<Quantity> {
        let mut left = self.factor()?;
        while let Some(operator @ (b'*' | b'/')) = self.peek() {
            self.cursor += 1;
            let right = self.factor()?;
            let is_division = operator == b'/';
            let is_valid = if is_division {
                right.unit.is_empty()
            } else {
                left.unit.is_empty() || right.unit.is_empty()
            };
            if !is_valid {
                return None;
            }

            let amount = if is_division {
                left.amount / right.amount
            } else {
                left.amount * right.amount
            };
            let unit = if left.unit.is_empty() {
                right.unit
            } else {
                left.unit
            };
            left = Quantity { amount, unit };
        }

        Some(left)
    }

    fn sum(&mut self) -> Option<Quantity> {
        let mut left = self.product()?;
        while let Some(operator @ (b'+' | b'-')) = self.peek() {
            self.cursor += 1;
            let right = self.product()?;
            let is_mixed = right.unit != left.unit;
            if is_mixed {
                return None;
            }

            let is_minus = operator == b'-';
            left.amount += if is_minus {
                -right.amount
            } else {
                right.amount
            };
        }

        Some(left)
    }
}

pub(crate) fn quantity_of(expression: &str) -> Option<Quantity> {
    ExpressionReader {
        bytes: expression.as_bytes(),
        text: expression,
        cursor: 0,
    }
    .read()
}

pub(crate) fn format_quantity(quantity: &Quantity) -> String {
    format!(
        "{}{}",
        format_number(js_round(quantity.amount * PRECISION) / PRECISION),
        quantity.unit
    )
}
