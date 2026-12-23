//! What `random()` and `random-item()` draw: a number that depends only on who shares it, so an
//! element keeps its values however often it is styled again (CSS Values 5, "Sharing Random
//! Values").

use std::cell::Cell;

use crate::javascript::number::{is_decimal, is_js_space, js_number};
use crate::values::evaluate::{top_level_arguments, Context};

const HASH_START: u64 = 0xcbf2_9ce4_8422_2325;
const HASH_STEP: u64 = 0x0000_0100_0000_01b3;
const MIX_FIRST: u64 = 0xbf58_476d_1ce4_e5b9;
const MIX_SECOND: u64 = 0x94d0_49bb_1331_11eb;
const SHIFTS: [u32; 3] = [30, 27, 31];
const HIGH_BITS: u32 = 32;
const DRAWS: f64 = 4_294_967_296.0;
const SEPARATOR: u8 = 0;

const AUTO: &str = "auto";
const FIXED: &str = "fixed";
const ELEMENT: &str = "element-scoped";
const PROPERTY: &str = "property-scoped";
const PROPERTY_INDEX: &str = "property-index-scoped";
const NAME_PREFIX: &str = "--";

/// Who draws: the parts of a random number's name that the value does not say.
#[derive(Debug, Clone, Default)]
pub struct Draws<'a> {
    /// What makes one run of the IDE draw other numbers than the next.
    pub seed: u64,
    /// The element, by its native id.
    pub element: u32,
    /// The part of it that is styled, empty for the element itself.
    pub part: &'a str,
    /// The property the value is of.
    pub property: &'a str,
    /// How many functions of the value drew before.
    pub index: Cell<u32>,
}

impl Draws<'_> {
    /// Counts the functions of a value from its first one again.
    pub(crate) fn restart(&self) {
        self.index.set(0);
    }
}

struct Hash(u64);

impl Hash {
    fn add(&mut self, bytes: &[u8]) {
        for byte in bytes.iter().chain([&SEPARATOR]) {
            self.0 = (self.0 ^ u64::from(*byte)).wrapping_mul(HASH_STEP);
        }
    }

    // The hash's bits spread out, as a number from 0 up to but not including 1.
    fn share(self) -> f64 {
        let [first, second, third] = SHIFTS;
        let mut bits = self.0;
        bits = (bits ^ (bits >> first)).wrapping_mul(MIX_FIRST);
        bits = (bits ^ (bits >> second)).wrapping_mul(MIX_SECOND);
        bits ^= bits >> third;
        f64::from(u32::try_from(bits >> HIGH_BITS).unwrap_or_default()) / DRAWS
    }
}

/// What a key says about who shares the number.
#[derive(Debug, Default, PartialEq)]
struct Key<'text> {
    name: Option<&'text str>,
    is_by_element: bool,
    is_by_property: bool,
    is_by_index: bool,
    fixed: Option<f64>,
}

fn key_of(text: &str) -> Option<Key<'_>> {
    let mut words = text.split(is_js_space).filter(|word| !word.is_empty());
    let mut key = Key::default();
    let mut has_words = false;
    while let Some(word) = words.next() {
        has_words = true;
        match word.to_ascii_lowercase().as_str() {
            AUTO => {
                key.is_by_element = true;
                key.is_by_property = true;
                key.is_by_index = true;
            }
            ELEMENT => key.is_by_element = true,
            PROPERTY => key.is_by_property = true,
            PROPERTY_INDEX => {
                key.is_by_property = true;
                key.is_by_index = true;
            }
            FIXED => {
                let number = words.next().filter(|number| is_decimal(number, false))?;
                key.fixed = Some(js_number(number)).filter(|share| *share <= 1.0);
                key.fixed?;
            }
            _ if word.starts_with(NAME_PREFIX) => key.name = Some(word),
            _ => return None,
        }
    }

    has_words.then_some(key)
}

fn drawn(key: &Key<'_>, draws: &Draws<'_>) -> f64 {
    let index = draws.index.get();
    draws.index.set(index.saturating_add(1));
    if let Some(share) = key.fixed {
        return share.min(1.0 - f64::EPSILON);
    }

    let mut hash = Hash(HASH_START ^ draws.seed);
    hash.add(key.name.unwrap_or_default().as_bytes());
    if key.is_by_element {
        hash.add(&draws.element.to_le_bytes());
        hash.add(draws.part.as_bytes());
    }

    if key.is_by_property {
        hash.add(draws.property.as_bytes());
    }

    if key.is_by_index {
        hash.add(&index.to_le_bytes());
    }

    hash.share()
}

/// The number `random()` draws, and its arguments without the key.
pub(crate) fn draw<'text>(inner: &'text str, context: &Context<'_>) -> Option<(f64, &'text str)> {
    let first = top_level_arguments(inner).first().copied()?;
    if let Some(key) = key_of(first) {
        let (_, rest) = inner.split_once(',')?;
        return Some((drawn(&key, &context.draws), rest));
    }

    let key = key_of(AUTO)?;
    Some((drawn(&key, &context.draws), inner))
}

/// The item `random-item()` picks.
pub(crate) fn random_item<'text>(inner: &'text str, context: &Context<'_>) -> Option<&'text str> {
    let arguments = top_level_arguments(inner);
    let (key, items) = arguments.split_first()?;
    let share = drawn(&key_of(key)?, &context.draws);
    let count: f64 = items.iter().map(|_| 1.0).sum();
    let picked = (share * count).floor();
    let mut index = 0.0;
    items.iter().copied().find(|_| {
        let is_picked = index >= picked;
        index += 1.0;
        is_picked
    })
}
