//! Box alignment: where a panel puts its lines and its children, and what a child asks of it.

use crate::javascript::object::{JsObject, WireValue};
use crate::values::keys::wire;
use crate::values::translate::single;
use crate::values::value::split_value;
use crate::values::Translation;

const NORMAL: &str = "normal";
const STRETCH: &str = "stretch";
const AUTO: &str = "auto";
const LEGACY: &str = "legacy";
const BASELINE: &str = "baseline";
const LAST_BASELINE: &str = "last baseline";
const SAFETIES: [&str; 2] = ["safe", "unsafe"];
const MAX_WORDS: usize = 2;

/// Where a thing sits in a box, and the sides of a flow, which a flex panel calls its own.
const PLACES: &[(&str, &str)] = &[
    ("start", "start"),
    ("center", "center"),
    ("end", "end"),
    ("flex-start", "flex-start"),
    ("flex-end", "flex-end"),
    ("flow-start", "flex-start"),
    ("flow-end", "flex-end"),
];

/// The sides of the child itself, and the middle of the element it is anchored to, which only a child
/// or `*-items` may name.
const OWN_PLACES: &[(&str, &str)] = &[
    ("self-start", "self-start"),
    ("self-end", "self-end"),
    ("anchor-center", "anchor-center"),
];

const SIDES: &[(&str, &str)] = &[("left", "left"), ("right", "right")];

const DISTRIBUTIONS: &[&str] = &["space-between", "space-around", "space-evenly", STRETCH];

/// Which property of the family a value is for.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Role {
    /// `align-content`, `justify-content`: how the space around the lines is shared out.
    Content,
    /// `align-items`, `justify-items`: what `align-self: auto` stands for.
    Items,
    /// `align-self`, `justify-self`.
    Own,
}

/// One property of the family.
#[derive(Debug, Clone, Copy)]
struct Slot {
    key: &'static str,
    role: Role,
    /// Whether it works along the lines of text (`justify-*`), where left and right are sides.
    is_inline: bool,
}

const fn slot(key: &'static str, role: Role, is_inline: bool) -> Slot {
    Slot {
        key,
        role,
        is_inline,
    }
}

const ALIGN_CONTENT: Slot = slot(wire::ALIGN_CONTENT, Role::Content, false);
const JUSTIFY_CONTENT: Slot = slot(wire::JUSTIFY_CONTENT, Role::Content, true);
const ALIGN_ITEMS: Slot = slot(wire::ALIGN_ITEMS, Role::Items, false);
const JUSTIFY_ITEMS: Slot = slot(wire::JUSTIFY_ITEMS, Role::Items, true);
const ALIGN_SELF: Slot = slot(wire::ALIGN_SELF, Role::Own, false);
const JUSTIFY_SELF: Slot = slot(wire::JUSTIFY_SELF, Role::Own, true);

impl Slot {
    fn places(self) -> impl Iterator<Item = &'static (&'static str, &'static str)> {
        let own: &[_] = match self.role {
            Role::Content => &[],
            Role::Items | Role::Own => OWN_PLACES,
        };
        let sides: &[_] = if self.is_inline { SIDES } else { &[] };
        PLACES.iter().chain(own).chain(sides)
    }

    fn place(self, word: &str) -> Option<&'static str> {
        self.places()
            .find(|(written, _)| *written == word)
            .map(|(_, sent)| *sent)
    }

    // A whole value that is one word. `normal` is what the host does when the key is not there,
    // save for a child, whose `normal` stretches whatever its panel says.
    fn single_word(self, word: &str) -> Option<WireValue> {
        let is_content = self.role == Role::Content;
        match word {
            NORMAL if self.role == Role::Own => return Some(WireValue::Text(STRETCH.to_owned())),
            NORMAL => return Some(WireValue::Null),
            AUTO if self.role == Role::Own => return Some(WireValue::Null),
            LEGACY if self.role == Role::Items && self.is_inline => return Some(WireValue::Null),
            BASELINE if !(is_content && self.is_inline) => {}
            STRETCH => {}
            _ if is_content && DISTRIBUTIONS.contains(&word) => {}
            _ => {
                return self
                    .place(word)
                    .map(|place| WireValue::Text(place.to_owned()))
            }
        }

        Some(WireValue::Text(word.to_owned()))
    }

    fn two_words(self, first: &str, second: &str) -> Option<WireValue> {
        let has_baseline = !(self.role == Role::Content && self.is_inline);
        let text = match (first, second) {
            ("first", BASELINE) if has_baseline => BASELINE.to_owned(),
            ("last", BASELINE) if has_baseline => LAST_BASELINE.to_owned(),
            (LEGACY, side) | (side, LEGACY) if self.role == Role::Items && self.is_inline => {
                let is_side = matches!(side, "left" | "right" | "center");
                return is_side.then(|| WireValue::Text(side.to_owned()));
            }
            (safety, place) if SAFETIES.contains(&safety) => {
                format!("{safety} {}", self.place(place)?)
            }
            _ => return None,
        };
        Some(WireValue::Text(text))
    }

    fn read(self, words: &[String]) -> Option<WireValue> {
        match words {
            [only] => self.single_word(only),
            [first, second] => self.two_words(first, second),
            _ => None,
        }
    }

    fn supported(self) -> String {
        let mut words: Vec<&str> = vec![NORMAL];
        match self.role {
            Role::Content => words.extend(DISTRIBUTIONS),
            Role::Items => words.push(STRETCH),
            Role::Own => words.extend([AUTO, STRETCH]),
        }

        words.extend(self.places().map(|(written, _)| *written));
        let has_baseline = !(self.role == Role::Content && self.is_inline);
        if has_baseline {
            words.extend([BASELINE, LAST_BASELINE]);
        }

        words.join(", ")
    }

    fn translate(self, value: &str) -> Translation {
        let words = split_value(&value.to_lowercase());
        self.read(&words).map_or_else(
            || {
                Err(format!(
                    "\"{value}\" is not supported (supported: {}, and \"safe\" or \"unsafe\" before a place)",
                    self.supported()
                ))
            },
            |sent| single(self.key, sent),
        )
    }

    // The word a shorthand gives both axes, where the second does not know the first's
    fn copied(self, words: &[String]) -> Option<WireValue> {
        let is_baseline = words.last().is_some_and(|word| word == BASELINE);
        let is_unknown = is_baseline && self.role == Role::Content;
        if is_unknown {
            return Some(WireValue::Text("start".to_owned()));
        }

        self.read(words)
    }
}

/// `align-content`.
pub(crate) fn align_content(value: &str) -> Translation {
    ALIGN_CONTENT.translate(value)
}

/// `justify-content`.
pub(crate) fn justify_content(value: &str) -> Translation {
    JUSTIFY_CONTENT.translate(value)
}

/// `align-items`.
pub(crate) fn align_items(value: &str) -> Translation {
    ALIGN_ITEMS.translate(value)
}

/// `justify-items`.
pub(crate) fn justify_items(value: &str) -> Translation {
    JUSTIFY_ITEMS.translate(value)
}

/// `align-self`: `auto` takes it back out.
pub(crate) fn align_self(value: &str) -> Translation {
    ALIGN_SELF.translate(value)
}

/// `justify-self`: `auto` takes it back out.
pub(crate) fn justify_self(value: &str) -> Translation {
    JUSTIFY_SELF.translate(value)
}

/// `place-content`: how lines and children share the space, down and then across.
pub(crate) fn place_content(value: &str) -> Translation {
    both(ALIGN_CONTENT, JUSTIFY_CONTENT, value)
}

/// `place-items`.
pub(crate) fn place_items(value: &str) -> Translation {
    both(ALIGN_ITEMS, JUSTIFY_ITEMS, value)
}

/// `place-self`.
pub(crate) fn place_self(value: &str) -> Translation {
    both(ALIGN_SELF, JUSTIFY_SELF, value)
}

// One value for both axes, or one for each; either may be two words (`safe center`).
fn both(align: Slot, justify: Slot, value: &str) -> Translation {
    let words = split_value(&value.to_lowercase());
    let whole = align.read(&words).zip(justify.copied(&words));
    let split = || {
        (1..=MAX_WORDS).find_map(|count| {
            let (first, second) = words.split_at_checked(count)?;
            align.read(first).zip(justify.read(second))
        })
    };
    let Some((down, across)) = whole.or_else(split) else {
        return Err(format!(
            "\"{value}\" is not one or two alignments such as \"center\" or \"start end\" (supported: {})",
            align.supported()
        ));
    };
    let mut object = JsObject::new();
    object.insert(align.key, down);
    object.insert(justify.key, across);
    Ok(object)
}
