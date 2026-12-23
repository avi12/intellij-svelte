//! Reads a calculation: sums, products, parentheses, the constants and the functions in it.

use crate::values::evaluate::close_paren_of;
use crate::values::evaluate::math::composed::composed;
use crate::values::evaluate::math::function::{Function, Strategy};
use crate::values::evaluate::math::node::{call, invert, product, sum, Node};
use crate::values::evaluate::random::draw;
use crate::values::evaluate::top_level_arguments;
use crate::values::evaluate::Context;
use crate::values::units::{leading_number, unit_of};

/// The deepest nesting that is read; a deeper one is left as written.
const MAX_DEPTH: usize = 64;

const LINE_WIDTH: &str = "line-width";

/// Names a calculation may use besides the constants, each with its number: the channels of a
/// relative color.
pub(crate) type Names<'a> = &'a [(&'a str, f64)];

/// Reads a function only the layout can answer, by its name (lower case) and what is between its
/// parentheses, as the host reads it.
pub(crate) type Asks = fn(name: &str, inner: &str) -> Option<String>;

/// What a calculation is read with.
#[derive(Clone, Copy)]
pub(crate) struct Scope<'a> {
    pub(crate) context: &'a Context<'a>,
    pub(crate) names: Names<'a>,
    /// The functions of the property that only the layout can answer.
    pub(crate) asks: Option<Asks>,
}

struct Reader<'text, 'scope> {
    text: &'text str,
    cursor: usize,
    depth: usize,
    scope: Scope<'scope>,
}

fn is_ident_byte(byte: u8) -> bool {
    byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_')
}

fn constant(name: &str) -> Option<f64> {
    Some(match name {
        "pi" => std::f64::consts::PI,
        "e" => std::f64::consts::E,
        "infinity" => f64::INFINITY,
        "-infinity" => f64::NEG_INFINITY,
        "nan" => f64::NAN,
        _ => return None,
    })
}

impl Reader<'_, '_> {
    fn rest(&self) -> &str {
        self.text.get(self.cursor..).unwrap_or_default()
    }

    // Skips spaces, and says whether there was one.
    fn skip(&mut self) -> bool {
        let trimmed = self.rest().trim_start_matches(|character: char| {
            character.is_whitespace() || character == '\u{feff}'
        });
        let spaces = self.rest().len() - trimmed.len();
        self.cursor += spaces;
        spaces > 0
    }

    fn peek(&mut self) -> Option<u8> {
        self.skip();
        self.rest().bytes().next()
    }

    fn number(&mut self) -> Option<Node> {
        let rest = self.rest();
        let (amount, length) = leading_number(rest)?;
        let after = rest.get(length..)?;
        let is_share = after.starts_with('%');
        let unit_length = if is_share {
            1
        } else {
            after.bytes().take_while(u8::is_ascii_alphabetic).count()
        };
        let unit = after.get(..unit_length)?.to_ascii_lowercase();
        self.cursor += length + unit_length;
        if unit.is_empty() {
            return Some(Node::number(amount));
        }

        let (base, factor) = unit_of(&unit, self.scope.context.units)?;
        Some(Node::amount(amount * factor, base))
    }

    fn name(&mut self) -> Option<Node> {
        let rest = self.rest();
        let length = rest.bytes().take_while(|byte| is_ident_byte(*byte)).count();
        let name = rest.get(..length)?.to_ascii_lowercase();
        let is_call = rest.as_bytes().get(length) == Some(&b'(');
        if !is_call {
            self.cursor += length;
            return self
                .scope
                .names
                .iter()
                .find(|(found, _)| *found == name)
                .map(|(_, amount)| *amount)
                .or_else(|| constant(&name))
                .map(Node::number);
        }

        let close = close_paren_of(rest, length);
        let inner = rest.get(length + 1..close)?;
        let found = read_call_at(&name, inner, self.scope, self.depth + 1)?;
        self.cursor += (close + 1).min(rest.len());
        Some(found)
    }

    fn factor(&mut self) -> Option<Node> {
        let first = self.peek()?;
        let is_group = first == b'(';
        if is_group {
            self.cursor += 1;
            self.depth += 1;
            let inner = self.sum()?;
            self.depth -= 1;
            let is_closed = self.peek() == Some(b')');
            self.cursor += usize::from(is_closed);
            return is_closed.then_some(inner);
        }

        let starts_number = leading_number(self.rest()).is_some();
        if starts_number {
            self.number()
        } else {
            self.name()
        }
    }

    fn product(&mut self) -> Option<Node> {
        let mut factors = vec![self.factor()?];
        while let Some(operator @ (b'*' | b'/')) = self.peek() {
            self.cursor += 1;
            let next = self.factor()?;
            let is_division = operator == b'/';
            factors.push(if is_division { invert(next)? } else { next });
        }

        product(factors)
    }

    fn sum(&mut self) -> Option<Node> {
        let is_too_deep = self.depth > MAX_DEPTH;
        if is_too_deep {
            return None;
        }

        let mut terms = vec![self.product()?];
        while let Some(operator @ (b'+' | b'-')) = self.peek() {
            self.cursor += 1;
            let next = self.product()?;
            let is_minus = operator == b'-';
            terms.push(if is_minus { next.negated()? } else { next });
        }

        sum(terms)
    }
}

fn read_sum(text: &str, scope: Scope<'_>, depth: usize) -> Option<Node> {
    let mut reader = Reader {
        text,
        cursor: 0,
        depth,
        scope,
    };
    let found = reader.sum()?;
    reader.peek().is_none().then_some(found)
}

/// Reads the sum in a text, `None` when it is not one.
pub(crate) fn read_calculation(text: &str, scope: Scope<'_>) -> Option<Node> {
    read_sum(text, scope, 0)
}

/// Whether a name (lower case) is a math function.
pub(crate) fn is_math(name: &str) -> bool {
    const SPECIAL: [&str; 5] = ["calc", "clamp", "progress", "calc-mix", "random"];
    SPECIAL.contains(&name) || Function::named(name).is_some()
}

/// Reads a math function by its name (lower case) and what is between its parentheses.
pub(crate) fn read_call(name: &str, inner: &str, scope: Scope<'_>) -> Option<Node> {
    read_call_at(name, inner, scope, 0)
}

fn read_call_at(name: &str, inner: &str, scope: Scope<'_>, depth: usize) -> Option<Node> {
    if let Some(asked) = scope.asks.and_then(|asks| asks(name, inner)) {
        return Some(Node::Asked(asked));
    }

    let is_calculation = name == "calc";
    if is_calculation {
        return read_sum(inner, scope, depth);
    }

    let is_random = name == "random";
    let (share, inner) = if is_random {
        let (share, inner) = draw(inner, scope.context)?;
        (Some(share), inner)
    } else {
        (None, inner)
    };
    let read = |text: &str| read_sum(text, scope, depth);
    let mut arguments = top_level_arguments(inner);
    let is_round = name == "round";
    if is_round {
        return read_round(&mut arguments, scope, depth);
    }

    match Function::named(name) {
        Some(function) => call(
            function,
            arguments
                .into_iter()
                .map(read)
                .collect::<Option<Vec<_>>>()?,
        ),
        None => composed(name, share, &arguments, &read),
    }
}

fn read_round(arguments: &mut Vec<&str>, scope: Scope<'_>, depth: usize) -> Option<Node> {
    let first = arguments.first()?.to_ascii_lowercase();
    let is_line = first == LINE_WIDTH;
    let strategy = Strategy::named(&first);
    let is_named = is_line || strategy.is_some();
    if is_named {
        arguments.remove(0);
    }

    let mut nodes = arguments
        .iter()
        .map(|text| read_sum(text, scope, depth))
        .collect::<Option<Vec<_>>>()?;
    if is_line {
        return line_width(&nodes, scope.context.device_pixel);
    }

    let is_whole = nodes.len() == 1 && nodes.first()?.kind()?.is_number();
    if is_whole {
        nodes.push(Node::number(1.0));
    }

    call(
        Function::Round(strategy.unwrap_or(Strategy::Nearest)),
        nodes,
    )
}

// A line is never thinner than one device pixel, and always a whole number of them.
fn line_width(nodes: &[Node], device_pixel: f64) -> Option<Node> {
    use crate::values::evaluate::math::kind::Base::Length;

    let width = nodes.first()?.amount_in(Some(Length))?;
    let step = match nodes.get(1) {
        Some(step) => step.amount_in(Some(Length))?,
        None => device_pixel,
    };
    let snap = |amount: f64| {
        let pixels = amount.abs() / device_pixel;
        let is_line = pixels > 0.0;
        let whole = if is_line {
            pixels.floor().max(1.0)
        } else {
            0.0
        };
        (whole * device_pixel).copysign(amount)
    };
    let steps = Function::Round(Strategy::Nearest).call(&[width, step]);
    let is_lost = steps == 0.0 && width != 0.0;
    let near = if is_lost { step.copysign(width) } else { steps };
    let has_step = nodes.len() > 1;
    Some(Node::amount(
        snap(if has_step { near } else { width }),
        Length,
    ))
}
