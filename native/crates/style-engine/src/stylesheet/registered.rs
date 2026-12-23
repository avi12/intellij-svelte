//! `@property`: a custom property with a type, a value of its own and a say on inheriting.

use crate::javascript::number::{is_decimal, js_trim};
use crate::stylesheet::declarations::parse_declarations;
use crate::syntax::split_top;
use crate::values::{parse_color, parse_length, split_value};

const ANY_SYNTAX: &str = "*";
const ALTERNATIVE: char = '|';
const SPACE_LIST: char = '+';
const COMMA_LIST: char = '#';
const CUSTOM_PREFIX: &str = "--";
const ANGLE_UNITS: [&str; 4] = ["deg", "grad", "rad", "turn"];
const TIME_UNITS: [&str; 2] = ["ms", "s"];

/// What `@property` says of one custom property.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Registered {
    /// `syntax`, without its quotes.
    pub syntax: String,
    /// `inherits`.
    pub is_inherited: bool,
    /// `initial-value`, what the property reads where nothing sets it.
    pub initial: Option<String>,
}

fn has_unit(text: &str, units: &[&str]) -> bool {
    units.iter().any(|unit| {
        text.strip_suffix(unit)
            .is_some_and(|amount| is_decimal(amount.trim_start_matches('-'), true))
    })
}

// Whether one value is of one component of a syntax. Lengths arrive in px, units resolved.
fn is_of(component: &str, value: &str) -> bool {
    let number = || is_decimal(value.trim_start_matches('-'), true);
    let percentage = || has_unit(value, &["%"]);
    match component {
        "<length>" => parse_length(value).is_some(),
        "<number>" => number(),
        "<integer>" => value.parse::<i64>().is_ok(),
        "<percentage>" => percentage(),
        "<length-percentage>" => parse_length(value).is_some() || percentage(),
        "<color>" => parse_color(value).is_some(),
        "<angle>" => has_unit(value, &ANGLE_UNITS),
        "<time>" => has_unit(value, &TIME_UNITS),
        // The other types (`<url>`, `<image>`, ...) are taken as written.
        other if other.starts_with('<') => true,
        keyword => keyword == value,
    }
}

/// Whether a value is one a syntax (`<length> | auto`, `<color>#`, `*`) allows.
pub(crate) fn is_of_syntax(syntax: &str, value: &str) -> bool {
    let value = js_trim(value);
    let is_any = syntax == ANY_SYNTAX;
    if is_any {
        return true;
    }

    syntax.split(ALTERNATIVE).map(js_trim).any(|component| {
        if let Some(item) = component.strip_suffix(SPACE_LIST) {
            return split_value(value).iter().all(|part| is_of(item, part));
        }

        if let Some(item) = component.strip_suffix(COMMA_LIST) {
            return split_top(value, b',').iter().all(|part| is_of(item, part));
        }

        is_of(component, value)
    })
}

impl Registered {
    /// Whether a resolved value is one the syntax allows.
    pub(crate) fn allows(&self, value: &str) -> bool {
        is_of_syntax(&self.syntax, value)
    }

    /// Whether it has a type, so its value is worked out where it is set.
    pub(crate) fn is_typed(&self) -> bool {
        self.syntax != ANY_SYNTAX
    }
}

/// Reads `@property --name { ... }`: the name and what it registers, or why it is skipped.
pub(crate) fn read_property_rule(name: &str, body: &str) -> Result<(String, Registered), String> {
    if !name.starts_with(CUSTOM_PREFIX) {
        return Err("it needs a name that starts with --".to_owned());
    }

    let declarations = parse_declarations(body);
    let find = |wanted: &str| {
        declarations
            .iter()
            .rev()
            .find(|declaration| declaration.property == wanted)
            .map(|declaration| js_trim(&declaration.value))
    };
    let syntax = find("syntax").ok_or("it needs a syntax")?;
    let inherits = match find("inherits") {
        Some("true") => true,
        Some("false") => false,
        _ => return Err("it needs inherits: true or false".to_owned()),
    };
    let registered = Registered {
        syntax: syntax.trim_matches(['"', '\'']).to_owned(),
        is_inherited: inherits,
        initial: find("initial-value").map(str::to_owned),
    };
    let needs_initial = registered.syntax != ANY_SYNTAX && registered.initial.is_none();
    if needs_initial {
        return Err("a syntax other than \"*\" needs an initial-value".to_owned());
    }

    Ok((name.to_owned(), registered))
}
