//! The sheets with their rules filed by what their rightmost compound names, as a browser files
//! them, so an element is only matched against rules that could pick it.

use std::cell::RefCell;
use std::collections::{HashMap, HashSet};
use std::sync::Arc;

use crate::selectors::ComplexSelector;
use crate::stylesheet::{FontFace, Registered, Rule, Stylesheet};
use crate::values::expand_attribute;
use crate::values::keys::wire::CONTENT;

#[derive(Debug, Clone, Copy)]
struct Place {
    sheet: usize,
    rule: usize,
}

/// A rule an element may match, with its place in the cascade.
pub(crate) struct Candidate<'a> {
    pub(crate) order: usize,
    pub(crate) file: &'a str,
    pub(crate) rule: &'a Rule,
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
    // A layer's rank is the last place its name is written across the sheets.
    layers: HashMap<String, usize>,
    has_host_states: bool,
    has_relational: bool,
    has_starting: bool,
    fonts: Vec<FontFace>,
    // `@property`; a later one of a name replaces the earlier.
    registered: HashMap<String, Registered>,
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
        for (i_sheet, sheet) in sheets.iter().enumerate() {
            for (i_rule, rule) in sheet.rules.iter().enumerate() {
                let order = set.places.len();
                set.places.push(Place {
                    sheet: i_sheet,
                    rule: i_rule,
                });
                set.has_starting |= rule.is_starting;
                for selector in &rule.selectors {
                    set.file(selector, order);
                    selector.add_read_attributes(&mut set.read_attributes);
                }

                let contents = rule
                    .declarations
                    .iter()
                    .filter(|declaration| declaration.property == CONTENT);
                for declaration in contents {
                    // Looking nothing up leaves the value as it was, noting every name asked.
                    let asked = RefCell::new(&mut set.read_attributes);
                    expand_attribute(&declaration.value, |name| {
                        asked.borrow_mut().insert(name.to_owned());
                        None
                    });
                }
            }

            set.has_relational |= sheet.has_relational;
            set.fonts.extend_from_slice(&sheet.fonts);
            let registered = sheet.registered.iter();
            set.registered
                .extend(registered.map(|(name, found)| (name.clone(), found.clone())));
        }

        set.layers = sheets
            .iter()
            .flat_map(|sheet| sheet.layers.iter())
            .enumerate()
            .map(|(i_layer, name)| (name.clone(), i_layer))
            .collect();
        set.sheets = sheets;
        set
    }

    fn file(&mut self, selector: &ComplexSelector, order: usize) {
        self.has_host_states |= selector.is_stateful;
        let last = selector.compounds.last();
        let bucket = if let Some(id) = last.and_then(|compound| compound.id.as_ref()) {
            self.by_id.entry(id.clone()).or_default()
        } else if let Some(class) = last.and_then(|compound| compound.classes.first()) {
            self.by_class.entry(class.clone()).or_default()
        } else if let Some(tag) = last.and_then(|compound| compound.tag.as_ref()) {
            self.by_tag.entry(tag.clone()).or_default()
        } else {
            &mut self.anything
        };
        file_under(bucket, order);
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
            })
        })
    }

    pub(crate) fn layer_rank(&self, name: &str) -> usize {
        self.layers.get(name).copied().unwrap_or(0)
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

    pub(crate) fn registered(&self) -> &HashMap<String, Registered> {
        &self.registered
    }

    pub(crate) fn has_starting_styles(&self) -> bool {
        self.has_starting
    }

    pub(crate) fn uses_relational_selectors(&self) -> bool {
        self.has_relational
    }
}
