//! Reads a stylesheet: rules (nested ones written out, `&` resolved) and the blocks that hold
//! them. Whatever cannot be used is named in `problems`, never dropped silently.

use indexmap::IndexMap;

use crate::javascript::number::js_trim;
use crate::media::{ContainerQuery, MediaQuery};
use crate::selectors::{parse_selector_list, split_list, ComplexSelector};
use crate::stylesheet::declarations::{
    cut, find_from, parse_declarations, without_comments, Declaration,
};
use crate::stylesheet::font_face::{read_font_face, FontFace};
use crate::stylesheet::places::{declare_layers, place_of, Place, LAYER_RULE};
use crate::stylesheet::registered::{read_property_rule, Registered};
use crate::stylesheet::scope::scope_selector_list;

const KEYFRAMES_RULE: &str = "@keyframes";
const PROPERTY_RULE: &str = "@property";
const FONT_FACE_RULE: &str = "@font-face";
const FULL_PERCENT: f64 = 100.0;
const SCOPE_PSEUDO: &str = ":scope";
const NESTING: char = '&';

/// An `@scope (root) to (limit)`: styled elements are under a root and not under a limit inside it.
#[derive(Debug, Clone)]
pub struct ScopeBounds {
    /// The roots.
    pub roots: Vec<ComplexSelector>,
    /// The limits.
    pub limits: Vec<ComplexSelector>,
}

/// A rule with what must hold for it to apply.
#[derive(Debug, Clone)]
pub struct Rule {
    /// The selectors as written, nesting resolved.
    pub selector_text: String,
    /// The parsed selectors.
    pub selectors: Vec<ComplexSelector>,
    /// The declarations, in order.
    pub declarations: Vec<Declaration>,
    /// Every `@media` around the rule.
    pub media: Vec<MediaQuery>,
    /// Every `@container` around the rule.
    pub containers: Vec<ContainerQuery>,
    /// The `@scope` limits above it.
    pub scope: Option<ScopeBounds>,
    /// The `@layer` it sits in.
    pub layer: Option<String>,
    /// Inside `@starting-style`: what the element moves from when it first shows.
    pub is_starting: bool,
}

/// One step of a `@keyframes` rule.
#[derive(Debug, Clone)]
pub struct Keyframe {
    /// How far through the animation, 0 to 100.
    pub offset: f64,
    /// What the step sets.
    pub declarations: Vec<Declaration>,
}

/// A stylesheet read.
#[derive(Debug, Clone)]
pub struct Stylesheet {
    /// The file, named in every problem.
    pub file: String,
    /// The rules that can apply.
    pub rules: Vec<Rule>,
    /// What was skipped, and why.
    pub problems: Vec<String>,
    /// Layer names in the order first written.
    pub layers: Vec<String>,
    /// `@keyframes` by name.
    pub keyframes: IndexMap<String, Vec<Keyframe>>,
    /// `@font-face`, in order.
    pub fonts: Vec<FontFace>,
    /// `@property` by name.
    pub registered: IndexMap<String, Registered>,
    /// Whether a rule's match depends on other elements (`:has()`, siblings, positions).
    pub has_relational: bool,
}

/// The state of one read.
pub(crate) struct Reader<'a> {
    file: &'a str,
    pub(crate) scope: Option<&'a str>,
    rules: Vec<Rule>,
    problems: Vec<String>,
    pub(crate) layers: Vec<String>,
    keyframes: IndexMap<String, Vec<Keyframe>>,
    registered: IndexMap<String, Registered>,
    fonts: Vec<FontFace>,
}

impl Reader<'_> {
    pub(crate) fn problem(&mut self, message: &str) {
        self.problems.push(format!("{}: {message}", self.file));
    }

    pub(crate) fn declare_layer(&mut self, name: String) {
        if !self.layers.contains(&name) {
            self.layers.push(name);
        }
    }
}

// The index of the `}` that closes the block opened just before `start`.
fn block_end(text: &str, start: usize) -> usize {
    let mut depth = 1_i32;
    for (i_byte, byte) in text.bytes().enumerate().skip(start) {
        match byte {
            b'{' => depth += 1,
            b'}' => depth -= 1,
            _ => {}
        }

        let is_closed = depth == 0;
        if is_closed {
            return i_byte;
        }
    }

    text.len()
}

// A rule's body is declarations and nested rules mixed.
fn split_body(body: &str) -> (String, Vec<(&str, &str)>) {
    let mut nested = Vec::new();
    let mut declarations = String::new();
    let mut start = 0;
    while let Some(found) = body.get(start..).and_then(|rest| rest.find([';', '{'])) {
        // A `;` ends a declaration; a `{` opens a nested block.
        let stop = start + found;
        let is_declaration = body.get(stop..).is_some_and(|rest| rest.starts_with(';'));
        if is_declaration {
            declarations.push_str(cut(body, start, stop + 1));
            start = stop + 1;
            continue;
        }

        let close = block_end(body, stop + 1);
        nested.push((js_trim(cut(body, start, stop)), cut(body, stop + 1, close)));
        start = close + 1;
    }

    declarations.push_str(body.get(start..).unwrap_or_default());
    (declarations, nested)
}

// A nested selector against its parents: `&` is the parent, no `&` is a descendant.
fn resolve_nested(parents: &[String], prelude: &str) -> Vec<String> {
    let own = split_list(prelude);
    if parents.is_empty() {
        return own.into_iter().map(str::to_owned).collect();
    }

    parents
        .iter()
        .flat_map(|parent| {
            own.iter().map(move |selector| {
                if selector.contains(NESTING) {
                    selector.replace(NESTING, parent)
                } else {
                    format!("{parent} {selector}")
                }
            })
        })
        .collect()
}

// Inside `@scope (root)`, `:scope` is the root, `&` the root without weight, and a selector with
// neither hangs from it.
fn scoped_to_root(selectors: &[String], root: &str) -> String {
    let written: Vec<String> = selectors
        .iter()
        .map(|selector| {
            let is_explicit = selector.contains(SCOPE_PSEUDO) || selector.contains(NESTING);
            let replaced = selector
                .replace(SCOPE_PSEUDO, &format!(":global(:is({root}))"))
                .replace(NESTING, &format!(":global(:where({root}))"));
            if is_explicit {
                replaced
            } else {
                format!(":global(:where({root})) {replaced}")
            }
        })
        .collect();
    written.join(", ")
}

fn push_rule(
    reader: &mut Reader<'_>,
    selectors: &[String],
    declarations: Vec<Declaration>,
    place: &Place,
) {
    let selector_text = selectors.join(", ");
    let rooted = match &place.scope {
        Some(scoping) => scoped_to_root(selectors, &scoping.root),
        None => selector_text.clone(),
    };
    match parse_selector_list(&scope_selector_list(&rooted, reader.scope)) {
        Err(error) => reader.problem(&format!("{selector_text} {{ ... }} is skipped: {error}")),
        Ok(parsed) => reader.rules.push(Rule {
            selector_text,
            selectors: parsed,
            declarations,
            media: place.media.clone(),
            containers: place.containers.clone(),
            scope: place
                .scope
                .as_ref()
                .and_then(|scoping| scoping.bounds.clone()),
            layer: place.layer.clone(),
            is_starting: place.is_starting,
        }),
    }
}

// A rule's declarations, then its nested rules and the blocks that hold more for the same selectors.
fn add_rule_block(reader: &mut Reader<'_>, selectors: &[String], body: &str, place: &Place) {
    let (declarations, nested) = split_body(body);
    let own = parse_declarations(&declarations);
    if !own.is_empty() {
        push_rule(reader, selectors, own, place);
    }

    for (prelude, inner) in nested {
        if !prelude.starts_with('@') {
            add_rule_block(reader, &resolve_nested(selectors, prelude), inner, place);
            continue;
        }

        if let Some(inside) = place_of(reader, prelude, place, true) {
            add_rule_block(reader, selectors, inner, &inside);
        }
    }
}

// A step's selector (`from`, `to`, `40%`): its offset.
fn keyframe_offset(selector: &str) -> Option<f64> {
    let lower = js_trim(selector).to_lowercase();
    let offset = match lower.as_str() {
        "from" => 0.0,
        "to" => FULL_PERCENT,
        other => {
            let number = js_trim(other.strip_suffix('%')?);
            if number.is_empty() {
                0.0
            } else {
                number.parse::<f64>().ok()?
            }
        }
    };
    (0.0..=FULL_PERCENT).contains(&offset).then_some(offset)
}

// A later `@keyframes` of the same name replaces the earlier one, keeping its position.
fn add_keyframes(reader: &mut Reader<'_>, prelude: &str, body: &str) {
    let name = js_trim(prelude.get(KEYFRAMES_RULE.len()..).unwrap_or_default());
    if name.is_empty() {
        reader.problem(&format!("{prelude} needs a name"));
        return;
    }

    let mut frames = Vec::new();
    let mut cursor = 0;
    while let Some(open) = find_from(body, '{', cursor) {
        let close = block_end(body, open + 1);
        let declarations = parse_declarations(cut(body, open + 1, close));
        for selector in split_list(cut(body, cursor, open)) {
            match keyframe_offset(selector) {
                None => reader.problem(&format!(
                    "\"{selector}\" in @keyframes {name} is not from, to or a percentage"
                )),
                Some(offset) => frames.push(Keyframe {
                    offset,
                    declarations: declarations.clone(),
                }),
            }
        }

        cursor = close + 1;
    }

    frames.sort_by(|left, right| left.offset.total_cmp(&right.offset));
    reader.keyframes.insert(name.to_owned(), frames);
}

fn parse_block(reader: &mut Reader<'_>, text: &str, place: &Place) {
    let mut cursor = 0;
    let length = text.len();
    while (0..length).contains(&cursor) {
        let open = find_from(text, '{', cursor);
        let semicolon = find_from(text, ';', cursor);
        if let Some(end) = semicolon.filter(|end| open.is_none_or(|brace| *end < brace)) {
            let statement = js_trim(cut(text, cursor, end));
            if statement.to_lowercase().starts_with(LAYER_RULE) {
                declare_layers(reader, statement, place.layer.as_deref());
            } else {
                reader.problem(&format!("{statement} is not supported"));
            }

            cursor = end + 1;
            continue;
        }

        let Some(open) = open else {
            return;
        };

        let prelude = js_trim(cut(text, cursor, open));
        let close = block_end(text, open + 1);
        let body = cut(text, open + 1, close);
        if prelude.to_lowercase().starts_with(KEYFRAMES_RULE) {
            add_keyframes(reader, prelude, body);
        } else if prelude.eq_ignore_ascii_case(FONT_FACE_RULE) {
            match read_font_face(body) {
                Ok(face) => reader.fonts.push(face),
                Err(reason) => reader.problem(&format!("{prelude} is skipped: {reason}")),
            }
        } else if prelude.to_lowercase().starts_with(PROPERTY_RULE) {
            let name = js_trim(prelude.get(PROPERTY_RULE.len()..).unwrap_or_default());
            match read_property_rule(name, body) {
                Ok((name, registered)) => {
                    reader.registered.insert(name, registered);
                }
                Err(reason) => reader.problem(&format!("{prelude} is skipped: {reason}")),
            }
        } else if prelude.starts_with('@') {
            if let Some(inside) = place_of(reader, prelude, place, false) {
                parse_block(reader, body, &inside);
            }
        } else {
            let selectors: Vec<String> =
                split_list(prelude).into_iter().map(str::to_owned).collect();
            add_rule_block(reader, &selectors, body, place);
        }

        cursor = close + 1;
    }
}

/// Reads a stylesheet; `scope` is the scope class of a component's `<style>`, `None` for a global file.
pub fn parse_stylesheet(css: &str, file: &str, scope: Option<&str>) -> Stylesheet {
    let text = without_comments(css);
    let mut reader = Reader {
        file,
        scope,
        rules: Vec::new(),
        problems: Vec::new(),
        layers: Vec::new(),
        keyframes: IndexMap::new(),
        registered: IndexMap::new(),
        fonts: Vec::new(),
    };
    parse_block(&mut reader, &text, &Place::default());
    let has_relational = reader
        .rules
        .iter()
        .any(|rule| rule.selectors.iter().any(|selector| selector.is_relational));
    Stylesheet {
        file: file.to_owned(),
        rules: reader.rules,
        problems: reader.problems,
        layers: reader.layers,
        keyframes: reader.keyframes,
        registered: reader.registered,
        fonts: reader.fonts,
        has_relational,
    }
}
