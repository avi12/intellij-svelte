//! The sheets with their rules filed by what their rightmost compound names, as a browser files
//! them, so an element is only matched against rules that could pick it.

use std::collections::{HashMap, HashSet};
use std::sync::Arc;

use crate::cascade::layers::LayerOrder;
use crate::cascade::substitution::Reads;
use crate::selectors::{ComplexSelector, FilingKey};
use crate::stylesheet::{
    CounterStyle, CounterStyles, CustomFunction, Declaration, FeatureValue, FontFace, FontPalette,
    Registered, Rule, Stylesheet,
};

#[derive(Debug, Clone, Copy)]
struct Place {
    sheet: usize,
    rule: usize,
    /// The rank of its layer; `None` outside every layer.
    layer: Option<usize>,
}

/// A rule an element may match, with its place in the cascade.
pub(crate) struct Candidate<'a> {
    pub(crate) order: usize,
    pub(crate) file: &'a str,
    pub(crate) rule: &'a Rule,
    /// The rank of its layer; `None` outside every layer.
    pub(crate) layer: Option<usize>,
}

/// What some rule asks for, which costs work on every element.
#[derive(Debug, Clone, Copy, Default)]
struct Asks {
    /// `@starting-style`.
    is_starting: bool,
    /// `style()` in an `@container`.
    is_style: bool,
}

/// The registered stylesheets, indexed once whenever they change.
#[derive(Debug, Default)]
pub struct RuleSet {
    sheets: Vec<Arc<Stylesheet>>,
    places: Vec<Place>,
    by_id: HashMap<String, Vec<usize>>,
    by_class: HashMap<String, Vec<usize>>,
    by_tag: HashMap<String, Vec<usize>>,
    anything: Vec<usize>,
    has_host_states: bool,
    has_relational: bool,
    asks: Asks,
    fonts: Vec<FontFace>,
    counter_styles: HashMap<String, CounterStyle>,
    feature_values: Vec<FeatureValue>,
    palettes: Vec<FontPalette>,
    // `@property`; a later one of a name replaces the earlier.
    registered: HashMap<String, Registered>,
    // `@function`; a later one of a name replaces the earlier.
    functions: HashMap<String, CustomFunction>,
    // The attributes a selector or an `attr()` reads, so a change of one restyles the element.
    read_attributes: HashSet<String>,
}

fn file_under(bucket: &mut Vec<usize>, order: usize) {
    let is_new = bucket.last() != Some(&order);
    if is_new {
        bucket.push(order);
    }
}

impl RuleSet {
    /// Indexes the sheets, in the order they were registered.
    pub fn new(sheets: Vec<Arc<Stylesheet>>) -> Self {
        let mut set = Self::default();
        let mut reads = Reads::default();
        let layers = LayerOrder::new(sheets.iter().map(AsRef::as_ref));
        for (i_sheet, sheet) in sheets.iter().enumerate() {
            for (i_rule, rule) in sheet.rules.iter().enumerate() {
                let order = set.places.len();
                set.places.push(Place {
                    sheet: i_sheet,
                    rule: i_rule,
                    layer: rule.layer.as_ref().map(|name| layers.rank(i_sheet, name)),
                });
                set.asks.is_starting |= rule.is_starting;
                set.asks.is_style |= rule.containers.iter().any(|query| query.needs.is_style);
                for selector in rule.selectors.iter() {
                    set.file(selector, order);
                    selector.add_read_attributes(&mut set.read_attributes);
                }

                for declaration in &rule.declarations {
                    reads.add(&declaration.value);
                }
            }

            for (name, function) in &sheet.functions {
                for step in &function.steps {
                    reads.add(&step.value);
                }

                set.functions.insert(name.clone(), function.clone());
            }

            set.has_relational |= sheet.has_relational;
            set.fonts.extend_from_slice(&sheet.fonts);
            set.feature_values.extend_from_slice(&sheet.feature_values);
            set.palettes.extend_from_slice(&sheet.palettes);
            let styles = sheet.counter_styles.iter();
            set.counter_styles
                .extend(styles.map(|(name, style)| (name.clone(), style.clone())));
            let registered = sheet.registered.iter();
            set.registered
                .extend(registered.map(|(name, found)| (name.clone(), found.clone())));
        }

        set.has_relational |= reads.is_counting_siblings;
        set.read_attributes.extend(reads.attributes);
        set.sheets = sheets;
        set
    }

    fn file(&mut self, selector: &ComplexSelector, order: usize) {
        self.has_host_states |= selector.is_stateful;
        let mut keys = Vec::new();
        selector.add_filing_keys(&mut keys);
        for key in keys {
            let bucket = match key {
                FilingKey::Identifier(id) => self.by_id.entry(id.to_owned()).or_default(),
                FilingKey::Class(class) => self.by_class.entry(class.to_owned()).or_default(),
                FilingKey::Tag(tag) => self.by_tag.entry(tag.to_owned()).or_default(),
                FilingKey::Anything => &mut self.anything,
            };
            file_under(bucket, order);
        }
    }

    /// What `@font-feature-values` names.
    pub(crate) fn feature_values(&self) -> &[FeatureValue] {
        &self.feature_values
    }

    /// What `@font-palette-values` names.
    pub(crate) fn palettes(&self) -> &[FontPalette] {
        &self.palettes
    }

    /// The counter styles the sheets define.
    pub(crate) fn counter_styles(&self) -> CounterStyles<'_> {
        CounterStyles(&self.counter_styles)
    }

    /// The rules that could pick an element with this tag, id and classes, in cascade order.
    pub(crate) fn candidates<'a>(
        &'a self,
        tag: &str,
        id: Option<&str>,
        classes: &[String],
    ) -> impl Iterator<Item = Candidate<'a>> {
        let mut orders: Vec<usize> = id
            .and_then(|found| self.by_id.get(found))
            .into_iter()
            .chain(classes.iter().filter_map(|name| self.by_class.get(name)))
            .chain(self.by_tag.get(tag))
            .chain(std::iter::once(&self.anything))
            .flatten()
            .copied()
            .collect();
        orders.sort_unstable();
        orders.dedup();
        orders.into_iter().filter_map(|order| {
            let place = self.places.get(order)?;
            let sheet = self.sheets.get(place.sheet)?;
            Some(Candidate {
                order,
                file: &sheet.file,
                rule: sheet.rules.get(place.rule)?,
                layer: place.layer,
            })
        })
    }

    pub(crate) fn sheets(&self) -> &[Arc<Stylesheet>] {
        &self.sheets
    }

    pub(crate) fn uses_host_states(&self) -> bool {
        self.has_host_states
    }

    pub(crate) fn reads_attribute(&self, name: &str) -> bool {
        self.read_attributes.contains(name)
    }

    pub(crate) fn fonts(&self) -> &[FontFace] {
        &self.fonts
    }

    pub(crate) fn functions(&self) -> &HashMap<String, CustomFunction> {
        &self.functions
    }

    pub(crate) fn registered(&self) -> &HashMap<String, Registered> {
        &self.registered
    }

    /// What the last `@position-try` rule of that name sets.
    pub(crate) fn position_try(&self, name: &str) -> Option<&[Declaration]> {
        self.sheets
            .iter()
            .rev()
            .find_map(|sheet| sheet.position_tries.get(name))
            .map(Vec::as_slice)
    }

    /// Whether an `@container` asks the style of an element, so every element answers for its own.
    pub(crate) fn has_style_queries(&self) -> bool {
        self.asks.is_style
    }

    pub(crate) fn has_starting_styles(&self) -> bool {
        self.asks.is_starting
    }

    pub(crate) fn uses_relational_selectors(&self) -> bool {
        self.has_relational
    }
}
