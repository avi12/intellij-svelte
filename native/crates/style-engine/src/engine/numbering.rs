//! What depends on the elements before an element: its counters, the depth of its quotes and the
//! mark of a list item. It is worked out once the whole tree is styled, in the order it is read.

mod counts;

use std::collections::HashMap;

use crate::cascade::ComputedStyle;
use crate::javascript::object::{JsObject, WireValue};
use crate::model::tree::Tree;
use crate::selectors::parts::Part;
use crate::stylesheet::CounterStyles;
use crate::values::generated::{pieces_of, Piece, Quote};
use crate::values::keys::{engine, wire};
use crate::values::lists::{counted, quote_pairs, Counted};
use crate::values::properties::is_engine_key;
use crate::values::string_or_name;
use counts::Counts;

const NONE: &str = "none";
const DISC: &str = "disc";
const INSIDE: &str = "inside";
const LIST_ITEM: &str = "list-item";
/// The quotes of `auto`: the first pair, then the one inside it.
const USUAL_QUOTES: [[&str; 2]; 2] = [["\u{201c}", "\u{201d}"], ["\u{2018}", "\u{2019}"]];
const GENERATING_KEYS: [&str; 5] = [
    engine::CONTENT_VALUE,
    engine::COUNTER_RESET,
    engine::COUNTER_INCREMENT,
    engine::COUNTER_SET,
    engine::QUOTES,
];

fn text_of<'a>(object: &'a JsObject, key: &str) -> Option<&'a str> {
    match object.get(key) {
        Some(WireValue::Text(text)) => Some(text),
        _ => None,
    }
}

fn part_of(style: &ComputedStyle, part: Part) -> Option<&JsObject> {
    let Some(WireValue::Object(parts)) = style.wire.get(wire::PARTS) else {
        return None;
    };
    match parts.get(part.name()) {
        Some(WireValue::Object(own)) => Some(own),
        _ => None,
    }
}

fn is_list_item(style: &ComputedStyle) -> bool {
    text_of(&style.wire, wire::DISPLAY) == Some(LIST_ITEM)
}

/// Whether the elements before this one change what it shows, or it changes those after it.
pub(super) fn is_counting(style: &ComputedStyle) -> bool {
    let is_generating =
        |object: &JsObject| GENERATING_KEYS.iter().any(|key| object.get(key).is_some());
    let has_part = [Part::Before, Part::After, Part::Marker]
        .into_iter()
        .filter_map(|part| part_of(style, part))
        .any(is_generating);
    is_list_item(style) || is_generating(&style.engine_keys) || has_part
}

fn counters_of(keys: &JsObject, key: &str) -> Vec<Counted> {
    text_of(keys, key).and_then(counted).unwrap_or_default()
}

fn increments_of(keys: &JsObject, is_item: bool, is_reversed: bool) -> Vec<(String, i64)> {
    let mut found: Vec<(String, i64)> = counters_of(keys, engine::COUNTER_INCREMENT)
        .into_iter()
        .map(|counter| (counter.name, counter.number.unwrap_or(1)))
        .collect();
    let is_named = found.iter().any(|(name, _)| name == LIST_ITEM);
    let is_counting_itself = is_item && !is_named;
    if is_counting_itself {
        found.push((LIST_ITEM.to_owned(), if is_reversed { -1 } else { 1 }));
    }

    found
}

/// The walk over one tree.
pub(super) struct Numbering<'a> {
    tree: &'a Tree,
    computed: &'a HashMap<u32, ComputedStyle>,
    styles: CounterStyles<'a>,
    counts: Counts,
    quote_depth: usize,
    /// The parts of each element that generate, as the host reads them.
    parts: HashMap<u32, JsObject>,
}

impl<'a> Numbering<'a> {
    pub(super) fn new(
        tree: &'a Tree,
        computed: &'a HashMap<u32, ComputedStyle>,
        styles: CounterStyles<'a>,
    ) -> Self {
        Self {
            tree,
            computed,
            styles,
            counts: Counts::default(),
            quote_depth: 0,
            parts: HashMap::new(),
        }
    }

    /// The parts of each element of a tree that generates any.
    pub(super) fn number(mut self, top: u32) -> HashMap<u32, JsObject> {
        self.visit(top);
        self.parts
    }

    fn visit(&mut self, id: u32) {
        let Some(style) = self.computed.get(&id) else {
            return;
        };

        let is_hidden = text_of(&style.wire, wire::DISPLAY) == Some(NONE);
        if is_hidden {
            return;
        }

        let parent = self.tree.parent(id);
        self.count(&style.engine_keys, Some(id), parent);
        let is_item = is_list_item(style);
        let mut parts = JsObject::new();
        let marker = is_item.then(|| self.marker(style)).flatten();
        let before = self.generated(style, Part::Before, id);
        for child in self.tree.children(id) {
            self.visit(*child);
        }

        let after = self.generated(style, Part::After, id);
        for (part, own) in [
            (Part::Marker, marker),
            (Part::Before, before),
            (Part::After, after),
        ] {
            if let Some(own) = own {
                parts.insert(part.name(), WireValue::Object(own));
            }
        }

        self.counts.leave(id);
        self.parts.insert(id, parts);
    }

    // The items below an element that count by their own `display`, not in a list of their own.
    fn has_items(&self, id: u32) -> bool {
        self.tree
            .children(id)
            .iter()
            .filter_map(|child| self.computed.get(child))
            .any(is_list_item)
    }

    // `list` is the element whose children the count goes over when it runs down, none for a part.
    fn count(&mut self, keys: &JsObject, list: Option<u32>, scope: Option<u32>) {
        let mut resets = counters_of(keys, engine::COUNTER_RESET);
        let is_list = list.is_some_and(|id| self.has_items(id));
        let is_named = resets.iter().any(|counter| counter.name == LIST_ITEM);
        let is_starting_anew = is_list && !is_named;
        if is_starting_anew {
            // As a browser's own stylesheet says of <ol> and <ul>.
            resets.extend(counted(LIST_ITEM).unwrap_or_default());
        }

        for counter in resets {
            let start = counter.number.unwrap_or_else(|| {
                let below = list.filter(|_| counter.is_reversed);
                below.map_or(0, |id| self.start_of_reversed(id, &counter.name))
            });
            self.counts
                .reset(&counter.name, scope, start, counter.is_reversed);
        }

        let is_item = list
            .and_then(|id| self.computed.get(&id))
            .is_some_and(is_list_item);
        let is_reversed = self.counts.is_reversed(LIST_ITEM);
        for (name, step) in increments_of(keys, is_item, is_reversed) {
            self.counts.increment(&name, scope, step);
        }

        for counter in counters_of(keys, engine::COUNTER_SET) {
            self.counts
                .set(&counter.name, scope, counter.number.unwrap_or(0));
        }
    }

    // Where a reversed counter starts so that its last item is number one.
    fn start_of_reversed(&self, id: u32, name: &str) -> i64 {
        let mut steps = Vec::new();
        self.collect_steps(id, name, &mut steps);
        let first = steps.first().copied().unwrap_or(0);
        -(first + steps.iter().sum::<i64>())
    }

    fn collect_steps(&self, id: u32, name: &str, steps: &mut Vec<i64>) {
        for child in self.tree.children(id) {
            let Some(style) = self.computed.get(child) else {
                continue;
            };

            let keys = &style.engine_keys;
            let is_own = |counter: &Counted| counter.name == name;
            let is_reset = counters_of(keys, engine::COUNTER_RESET).iter().any(is_own);
            let increments = increments_of(keys, is_list_item(style), true);
            steps.extend(
                increments
                    .iter()
                    .filter(|(own, _)| own == name)
                    .map(|(_, step)| step),
            );
            let is_nested = name == LIST_ITEM && self.has_items(*child);
            let is_same_count = !is_reset && !is_nested;
            if is_same_count {
                self.collect_steps(*child, name, steps);
            }
        }
    }

    // The part as the host reads it, `None` when it shows nothing.
    fn generated(&mut self, style: &ComputedStyle, part: Part, id: u32) -> Option<JsObject> {
        let own = part_of(style, part)?;
        self.count(own, None, Some(id));
        let quotes = text_of(own, engine::QUOTES)
            .or_else(|| text_of(&style.engine_keys, engine::QUOTES))
            .map(str::to_owned);
        let mut shown = shown_keys(own);
        if let Some(value) = text_of(own, engine::CONTENT_VALUE) {
            let (pieces, alternative) = pieces_of(value)?;
            self.write_content(&mut shown, &pieces, &alternative, quotes.as_deref());
        }

        Some(shown)
    }

    fn write_content(
        &mut self,
        shown: &mut JsObject,
        pieces: &[Piece],
        alternative: &[Piece],
        quotes: Option<&str>,
    ) {
        let mut written: Vec<WireValue> = Vec::new();
        let mut text = String::new();
        for piece in pieces {
            if let Piece::Picture(picture) = piece {
                written.push(picture.clone());
                continue;
            }

            let part = self.text_of_piece(piece, quotes);
            text.push_str(&part);
            written.push(WireValue::Text(part));
        }

        shown.insert(wire::CONTENT, WireValue::Text(text));
        let has_pictures = written
            .iter()
            .any(|piece| !matches!(piece, WireValue::Text(_)));
        if has_pictures {
            shown.insert(wire::CONTENT_PIECES, WireValue::Array(written));
        }

        if !alternative.is_empty() {
            let spoken: String = alternative
                .iter()
                .map(|piece| self.text_of_piece(piece, quotes))
                .collect();
            shown.insert(wire::CONTENT_ALT, WireValue::Text(spoken));
        }
    }

    fn text_of_piece(&mut self, piece: &Piece, quotes: Option<&str>) -> String {
        match piece {
            Piece::Text(text) => text.clone(),
            Piece::Picture(_) => String::new(),
            Piece::Quote(quote) => self.quote(*quote, quotes),
            Piece::Counter {
                name,
                separator,
                style,
            } => {
                let written = |count: i64| {
                    let is_unwritten = style == NONE;
                    if is_unwritten {
                        String::new()
                    } else {
                        self.styles.write(style, count).text
                    }
                };
                match separator {
                    None => written(self.counts.last(name)),
                    Some(separator) => self
                        .counts
                        .all(name)
                        .into_iter()
                        .map(written)
                        .collect::<Vec<_>>()
                        .join(separator),
                }
            }
        }
    }

    fn quote(&mut self, quote: Quote, quotes: Option<&str>) -> String {
        let is_opening = matches!(quote, Quote::Open | Quote::HiddenOpen);
        let depth = if is_opening {
            self.quote_depth += 1;
            self.quote_depth - 1
        } else {
            // A quote closed that none opened shows nothing.
            let Some(depth) = self.quote_depth.checked_sub(1) else {
                return String::new();
            };
            self.quote_depth = depth;
            depth
        };
        let is_hidden = matches!(quote, Quote::HiddenOpen | Quote::HiddenClose);
        let is_silent = is_hidden || quotes == Some(NONE);
        if is_silent {
            return String::new();
        }

        let side = usize::from(!is_opening);
        let own = quotes.and_then(quote_pairs).and_then(|pairs| {
            let pair = pairs.get(depth).or_else(|| pairs.last())?;
            pair.get(side).cloned()
        });
        own.unwrap_or_else(|| {
            let pair = USUAL_QUOTES.get(depth).or_else(|| USUAL_QUOTES.last());
            pair.and_then(|pair| pair.get(side))
                .map_or_else(String::new, |mark| (*mark).to_owned())
        })
    }

    // The mark before a list item: its own content, a picture, or its number in the list's style.
    fn marker(&mut self, style: &ComputedStyle) -> Option<JsObject> {
        let keys = &style.engine_keys;
        let own = part_of(style, Part::Marker);
        let mut shown = own.map_or_else(JsObject::new, shown_keys);
        let position = text_of(keys, engine::LIST_STYLE_POSITION).filter(|place| *place == INSIDE);
        if let Some(position) = position {
            shown.insert(wire::MARKER_POSITION, WireValue::Text(position.to_owned()));
        }

        let content = own.and_then(|own| own.get(wire::CONTENT));
        if content.is_some() {
            let value = own.and_then(|own| text_of(own, engine::CONTENT_VALUE));
            if let Some((pieces, alternative)) = value.and_then(pieces_of) {
                let quotes = text_of(keys, engine::QUOTES).map(str::to_owned);
                self.write_content(&mut shown, &pieces, &alternative, quotes.as_deref());
            }

            return Some(shown);
        }

        let picture = keys
            .get(engine::LIST_STYLE_IMAGE)
            .filter(|picture| **picture != WireValue::Null);
        if let Some(picture) = picture {
            shown.insert(wire::CONTENT, WireValue::Text(String::new()));
            shown.insert(
                wire::CONTENT_PIECES,
                WireValue::Array(vec![picture.clone(), WireValue::Text(" ".to_owned())]),
            );
            return Some(shown);
        }

        let kind = text_of(keys, engine::LIST_STYLE_TYPE).unwrap_or(DISC);
        let is_unmarked = kind == NONE;
        if is_unmarked {
            return None;
        }

        let text = quoted(kind).unwrap_or_else(|| {
            let written = self.styles.write(kind, self.counts.last(LIST_ITEM));
            format!("{}{}{}", written.prefix, written.text, written.suffix)
        });
        shown.insert(wire::CONTENT, WireValue::Text(text));
        Some(shown)
    }
}

// The text of a `list-style-type` that is a string, `None` for a name.
fn quoted(kind: &str) -> Option<String> {
    kind.starts_with(['"', '\''])
        .then(|| string_or_name(kind))
        .flatten()
}

fn shown_keys(own: &JsObject) -> JsObject {
    let mut shown = own.clone();
    shown.retain(|key, _| !is_engine_key(key));
    shown
}

// `content` on an element itself: a picture in the place of its text.
fn replace_text(shown: &mut JsObject, value: &str) {
    shown.remove(wire::CONTENT);
    let Some((pieces, alternative)) = pieces_of(value) else {
        return;
    };

    let pictures = pieces.into_iter().filter_map(|piece| match piece {
        Piece::Picture(picture) => Some(picture),
        _ => None,
    });
    shown.insert(wire::CONTENT_PIECES, WireValue::Array(pictures.collect()));
    let spoken: String = alternative
        .into_iter()
        .filter_map(|piece| match piece {
            Piece::Text(text) => Some(text),
            _ => None,
        })
        .collect();
    if !spoken.is_empty() {
        shown.insert(wire::CONTENT_ALT, WireValue::Text(spoken));
    }
}

/// The style object of an element as the host reads it, its generating parts written out.
pub(super) fn written_out(style: &ComputedStyle, generated: Option<&JsObject>) -> JsObject {
    let mut parts = JsObject::new();
    if let Some(WireValue::Object(own)) = style.wire.get(wire::PARTS) {
        for (name, value) in own.iter() {
            let is_generated = [Part::Before, Part::After, Part::Marker]
                .iter()
                .any(|part| part.name() == name.as_ref());
            if !is_generated {
                parts.insert(name.to_string(), value.clone());
            }
        }
    }

    if let Some(generated) = generated {
        parts.assign(generated);
    }

    let mut shown = style.wire.clone();
    if let Some(value) = text_of(&style.engine_keys, engine::CONTENT_VALUE) {
        replace_text(&mut shown, value);
    }

    if parts.is_empty() {
        shown.remove(wire::PARTS);
    } else {
        shown.insert(wire::PARTS, WireValue::Object(parts));
    }

    shown
}
