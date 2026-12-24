//! Reads a stylesheet: rules (nested ones written out, `&` resolved) and the blocks that hold
//! them. Whatever cannot be used is named in `problems`, never dropped silently.

use std::sync::Arc;

use indexmap::IndexMap;

use crate::media::{ContainerQuery, CustomMedia, MediaQuery};
use crate::selectors::{
    before_global, read_selectors, scope_root_selector, ComplexSelector, Namespaces,
    SelectorContext,
};
use crate::stylesheet::counter_style::{read_counter_style, CounterStyle};
use crate::stylesheet::declarations::{parse_declarations, Declaration};
use crate::stylesheet::font_face::{read_font_face, FontFace};
use crate::stylesheet::font_values::{
    read_feature_values, read_font_palette, FeatureValue, FontPalette,
};
use crate::stylesheet::function::{read_function, CustomFunction};
use crate::stylesheet::keyframes::{keyframes_name, read_steps, Keyframe};
use crate::stylesheet::pieces::{pieces, Piece};
use crate::stylesheet::places::{place_of, Place};
use crate::stylesheet::position_try::{read_position_try, POSITION_TRY_RULE};
use crate::stylesheet::registered::{read_property_rule, Registered};
use crate::stylesheet::statements::read_at_statement;
use crate::syntax::{after_word, split_list, without_comments};

const FONT_FACE_RULE: &str = "@font-face";
const COUNTER_STYLE_RULE: &str = "@counter-style";
const FEATURE_VALUES_RULE: &str = "@font-feature-values";
const PAGE_RULE: &str = "@page";
const PALETTE_VALUES_RULE: &str = "@font-palette-values";
const NESTING: char = '&';
const SCOPE_TEXT: &str = ":scope";
// The most selectors a nested rule is written out with in the message that names it.
const MOST_WRITTEN: usize = 16;

/// An `@scope (root) to (limit)`: styled elements are in a root and not in a limit inside it.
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
    pub selectors: Arc<[ComplexSelector]>,
    /// The declarations, in order.
    pub declarations: Vec<Declaration>,
    /// Every `@media` around the rule.
    pub media: Vec<MediaQuery>,
    /// Every `@container` around the rule.
    pub containers: Vec<ContainerQuery>,
    /// Every `@scope` around the rule, the outermost first.
    pub scopes: Vec<Arc<ScopeBounds>>,
    /// The `@layer` it sits in.
    pub layer: Option<String>,
    /// Inside `@starting-style`: what the element moves from when it first shows.
    pub is_starting: bool,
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
    /// `@position-try` by name: what each sets.
    pub position_tries: IndexMap<String, Vec<Declaration>>,
    /// `@counter-style`, by name; a later one of a name replaces the earlier.
    pub counter_styles: IndexMap<String, CounterStyle>,
    /// `@font-feature-values`, in the order they are written.
    pub feature_values: Vec<FeatureValue>,
    /// `@font-palette-values`, in the order they are written.
    pub palettes: Vec<FontPalette>,
    /// `@property` by name.
    pub registered: IndexMap<String, Registered>,
    /// `@function` by name.
    pub functions: IndexMap<String, CustomFunction>,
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
    position_tries: IndexMap<String, Vec<Declaration>>,
    counter_styles: IndexMap<String, CounterStyle>,
    feature_values: Vec<FeatureValue>,
    palettes: Vec<FontPalette>,
    functions: IndexMap<String, CustomFunction>,
    pub(crate) custom_media: CustomMedia,
    pub(crate) namespaces: Arc<Namespaces>,
    /// Whether a rule or a block was read: `@charset`, `@import` and `@namespace` go before them.
    pub(crate) has_begun: bool,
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

    /// What the selectors of a block are read in: its place, and the rule around it.
    pub(crate) fn context(&self, place: &Place, around: Option<&Around>) -> SelectorContext {
        SelectorContext {
            scope_class: self.scope.filter(|class| !class.is_empty()).map(Arc::from),
            parents: around.and_then(|around| around.selectors.clone()),
            is_rooted: !place.scopes.is_empty(),
            is_global: place.is_global,
            namespaces: Arc::clone(&self.namespaces),
        }
    }
}

/// The rule a block is inside of.
#[derive(Debug, Clone)]
pub(crate) struct Around {
    texts: Vec<String>,
    /// `None` right inside a `:global { ... }` that no rule is around.
    selectors: Option<Arc<[ComplexSelector]>>,
}

/// The index of the `}` that closes the block opened just before `start`.
pub(crate) fn block_end(text: &str, start: usize) -> usize {
    start
        .checked_sub(1)
        .and_then(|open| crate::syntax::closing(text, open))
        .unwrap_or(text.len())
}

// A nested selector as a message writes it: `&` is the parent, no `&` is a descendant.
fn written_out(parents: &[String], prelude: &str) -> Vec<String> {
    let own = split_list(prelude);
    let is_long = parents.len() * own.len() > MOST_WRITTEN;
    let is_as_written = parents.is_empty() || is_long;
    if is_as_written {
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

fn push_rule(reader: &mut Reader<'_>, around: &Around, text: &str, place: &Place) {
    let declarations = parse_declarations(text);
    let selectors = around
        .selectors
        .as_ref()
        .filter(|_| !declarations.is_empty());
    let Some(selectors) = selectors else {
        return;
    };

    reader.rules.push(Rule {
        selector_text: around.texts.join(", "),
        selectors: Arc::clone(selectors),
        declarations,
        media: place.media.clone(),
        containers: place.containers.clone(),
        scopes: place.scopes.clone(),
        layer: place.layer.clone(),
        is_starting: place.is_starting,
    });
}

// A style rule: its selectors, then what its block holds.
fn read_rule(
    reader: &mut Reader<'_>,
    prelude: &str,
    body: &str,
    around: Option<&Around>,
    place: &Place,
) {
    let parents: &[String] = around.map_or(&[], |around| &around.texts);
    let texts = written_out(parents, prelude);
    // `.a :global { ... }` holds rules that reach every component inside `.a`.
    let global = before_global(prelude);
    let inside = Place {
        is_global: place.is_global || global.is_some(),
        ..place.clone()
    };
    let own = global.unwrap_or(prelude);
    let is_only_global = own.is_empty();
    if is_only_global {
        let around = Around {
            texts,
            selectors: around.and_then(|around| around.selectors.clone()),
        };
        read_block(reader, body, Some(&around), &inside);
        return;
    }

    let selector_text = texts.join(", ");
    match read_selectors(own, &reader.context(place, around)) {
        Err(error) => reader.problem(&format!("{selector_text} {{ ... }} is skipped: {error}")),
        Ok(found) => {
            for note in found.notes {
                reader.problem(&format!("{selector_text} {{ ... }}: {note}"));
            }

            let is_matching = !found.selectors.is_empty();
            if is_matching {
                let around = Around {
                    texts,
                    selectors: Some(found.selectors.into()),
                };
                read_block(reader, body, Some(&around), &inside);
            }
        }
    }
}

// `@keyframes` of a name again replaces the earlier one, keeping its position.
fn add_keyframes(reader: &mut Reader<'_>, prelude: &str, name: &str, body: &str) {
    if name.is_empty() {
        reader.problem(&format!("{prelude} needs a name"));
        return;
    }

    let (frames, refused) = read_steps(body);
    for selector in refused {
        reader.problem(&format!(
            "\"{selector}\" in @keyframes {name} is not from, to or a percentage"
        ));
    }

    reader.keyframes.insert(name.to_owned(), frames);
}

// What follows the name of an `@`-rule, `None` for another rule.
fn rule_name<'text>(prelude: &'text str, rule: &str) -> Option<&'text str> {
    let start = prelude.get(..rule.len())?;
    start
        .eq_ignore_ascii_case(rule)
        .then(|| prelude.get(rule.len()..).unwrap_or_default())
}

// What the text of the elements is written with: a font, names for its features and its colors, or
// a counter style. `false` for any other rule.
fn add_text_definition(reader: &mut Reader<'_>, prelude: &str, body: &str) -> bool {
    if prelude.eq_ignore_ascii_case(FONT_FACE_RULE) {
        let (face, wrong) = read_font_face(body);
        let is_skipped = if face.is_none() { " is skipped" } else { "" };
        for reason in wrong {
            reader.problem(&format!("{prelude}{is_skipped}: {reason}"));
        }

        reader.fonts.extend(face);
        return true;
    }

    if let Some(families) = rule_name(prelude, FEATURE_VALUES_RULE) {
        let (values, wrong) = read_feature_values(families, body);
        for reason in wrong {
            reader.problem(&format!("{prelude}: {reason}"));
        }

        reader.feature_values.extend(values);
        return true;
    }

    let outcome = if let Some(name) = rule_name(prelude, PALETTE_VALUES_RULE) {
        read_font_palette(name, body).map(|palette| reader.palettes.push(palette))
    } else if let Some(name) = rule_name(prelude, COUNTER_STYLE_RULE) {
        read_counter_style(name, body).map(|(name, style)| {
            reader.counter_styles.insert(name, style);
        })
    } else if rule_name(prelude, PAGE_RULE).is_some() {
        Err("an IDE prints no pages".to_owned())
    } else {
        return false;
    };
    if let Err(reason) = outcome {
        reader.problem(&format!("{prelude} is skipped: {reason}"));
    }

    true
}

/// Reads an at-rule with a block that holds no style rules; `false` when it is not one.
fn read_at_block(reader: &mut Reader<'_>, prelude: &str, body: &str) -> bool {
    if let Some(name) = keyframes_name(prelude) {
        add_keyframes(reader, prelude, name, body);
        return true;
    }

    if let Some(written) = after_word(prelude, "@function") {
        match read_function(written, body, &reader.custom_media) {
            Ok((name, function)) => {
                reader.functions.insert(name, function);
            }
            Err(reason) => reader.problem(&format!("{prelude} is skipped: {reason}")),
        }

        return true;
    }

    if let Some(name) = after_word(prelude, "@property") {
        match read_property_rule(name, body) {
            Ok((name, registered)) => {
                reader.registered.insert(name, registered);
            }
            Err(reason) => reader.problem(&format!("{prelude} is skipped: {reason}")),
        }

        return true;
    }

    if let Some(name) = rule_name(prelude, POSITION_TRY_RULE) {
        match read_position_try(name, body) {
            Ok((name, declarations, wrong)) => {
                for reason in wrong {
                    reader.problem(&format!("{prelude}: {reason}"));
                }

                reader.position_tries.insert(name, declarations);
            }
            Err(reason) => reader.problem(&format!("{prelude} is skipped: {reason}")),
        }

        return true;
    }

    add_text_definition(reader, prelude, body)
}

// Reads a block: that of the whole sheet, of an at-rule, or of a rule (`around`), whose
// declarations and nested rules may come in any order.
fn read_block(reader: &mut Reader<'_>, text: &str, around: Option<&Around>, place: &Place) {
    // Declarations right inside an `@scope` are the root's.
    let ruled = around.filter(|around| around.selectors.is_some());
    let is_scoped = ruled.is_none() && !place.scopes.is_empty();
    let root = is_scoped.then(|| Around {
        texts: vec![SCOPE_TEXT.to_owned()],
        selectors: Some(Arc::new([scope_root_selector()])),
    });
    let styled = ruled.or(root.as_ref());
    for piece in pieces(text) {
        match piece {
            Piece::Declarations(found) => match styled {
                Some(styled) => push_rule(reader, styled, found, place),
                None => reader.problem(&format!("{found} is not supported")),
            },
            Piece::Statement(statement) => {
                read_at_statement(reader, statement, place, ruled.is_some());
            }
            Piece::Block { prelude, body } => {
                let is_at_rule = prelude.starts_with('@');
                if !is_at_rule {
                    reader.has_begun = true;
                    read_rule(reader, prelude, body, around, place);
                    continue;
                }

                let is_read = read_at_block(reader, prelude, body);
                reader.has_begun = true;
                if is_read {
                    continue;
                }

                if let Some(inside) = place_of(reader, prelude, place, around) {
                    // An `@scope` starts anew: its root is what the rules inside hang from.
                    let is_rerooted = inside.scopes.len() > place.scopes.len();
                    read_block(reader, body, around.filter(|_| !is_rerooted), &inside);
                }
            }
        }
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
        position_tries: IndexMap::new(),
        counter_styles: IndexMap::new(),
        feature_values: Vec::new(),
        palettes: Vec::new(),
        functions: IndexMap::new(),
        custom_media: CustomMedia::default(),
        namespaces: Arc::default(),
        has_begun: false,
    };
    read_block(&mut reader, &text, None, &Place::default());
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
        functions: reader.functions,
        fonts: reader.fonts,
        position_tries: reader.position_tries,
        counter_styles: reader.counter_styles,
        feature_values: reader.feature_values,
        palettes: reader.palettes,
        has_relational,
    }
}
