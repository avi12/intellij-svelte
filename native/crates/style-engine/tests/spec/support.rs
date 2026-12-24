//! A tree built a node at a time, and one element styled by stylesheets.

use std::collections::HashMap;
use std::sync::Arc;

use serde_json::Value;
use style_engine::cascade::compute_style;
use style_engine::cascade::BoxSize;
use style_engine::cascade::Computation;
use style_engine::cascade::ComputedStyle;
use style_engine::cascade::Input;
use style_engine::cascade::RuleSet;
use style_engine::environment::Environment;
use style_engine::selectors::matches_selector;
use style_engine::selectors::parse_selector;
use style_engine::stylesheet::parse_stylesheet;
use style_engine::values::property_of;
use style_engine::Tree;

const WIDTH: f64 = 800.0;
const HEIGHT: f64 = 600.0;

/// A light desktop with an 800 by 600 surface.
pub(crate) fn light() -> Environment {
    Environment {
        width: WIDTH,
        height: HEIGHT,
        ..Environment::default()
    }
}

pub(crate) fn dark() -> Environment {
    Environment {
        is_dark: true,
        ..light()
    }
}

#[derive(Default)]
pub(crate) struct Dom {
    pub(crate) tree: Tree,
    children: HashMap<u32, Vec<u32>>,
    next: u32,
}

impl Dom {
    /// Adds an element with the attributes of a JSON object under `parent`, and returns its id.
    pub(crate) fn add(&mut self, tag: &str, attributes: &Value, parent: Option<u32>) -> u32 {
        let id = self.next;
        self.next += 1;
        self.tree.create(id, tag);
        for (name, value) in attributes.as_object().unwrap() {
            self.tree.set_attribute(id, name, value.clone());
        }

        if let Some(parent) = parent {
            let siblings = self.children.entry(parent).or_default();
            siblings.push(id);
            self.tree.set_children(parent, siblings.clone());
        }

        id
    }

    /// An element with a `class` alone.
    pub(crate) fn classed(&mut self, tag: &str, classes: &str, parent: Option<u32>) -> u32 {
        self.add(tag, &serde_json::json!({ "class": classes }), parent)
    }

    pub(crate) fn matches(&self, selector: &str, id: u32) -> bool {
        let parsed = parse_selector(selector).unwrap();
        matches_selector(&parsed, &self.tree, id)
    }
}

/// What an element is styled from; `Styling::from_css` fills in a light desktop and no parent.
pub(crate) struct Styling<'a> {
    pub(crate) sheets: Vec<(&'a str, Option<&'a str>)>,
    pub(crate) environment: Environment,
    pub(crate) parent: Option<&'a ComputedStyle>,
    pub(crate) before: Option<&'a ComputedStyle>,
    pub(crate) container_id: u32,
    pub(crate) sizes: HashMap<u32, BoxSize>,
}

impl<'a> Styling<'a> {
    pub(crate) fn from_css(css: &'a str) -> Self {
        Self {
            sheets: vec![(css, None)],
            environment: light(),
            parent: None,
            before: None,
            container_id: u32::MAX,
            sizes: HashMap::new(),
        }
    }

    pub(crate) fn compute(&self, dom: &Dom, id: u32) -> Computation {
        let sheets = self
            .sheets
            .iter()
            .map(|&(css, scope)| Arc::new(parse_stylesheet(css, "a.css", scope)))
            .collect();
        let rules = RuleSet::new(sheets);
        compute_style(Input {
            tree: &dom.tree,
            id,
            container_id: self.container_id,
            parent: self.parent,
            before: self.before,
            rules: &rules,
            environment: &self.environment,
            sizes: &self.sizes,
        })
    }
}

/// The `style` object an element gets.
pub(crate) fn wire_of(computation: &Computation) -> Value {
    serde_json::from_str(&computation.style.wire.to_json()).unwrap()
}

/// The `style` object of an element styled by one global sheet.
pub(crate) fn styled(css: &str, dom: &Dom, id: u32) -> Value {
    wire_of(&Styling::from_css(css).compute(dom, id))
}

/// The keys a property writes for a value it reads.
pub(crate) fn translated(property: &str, value: &str) -> Value {
    let object = property_of(property).unwrap().translate(value).unwrap();
    serde_json::from_str(&object.to_json()).unwrap()
}

/// One value of what a property writes, by its JSON pointer: `/clipPath/shape`.
pub(crate) fn written_at(property: &str, value: &str, pointer: &str) -> Value {
    translated(property, value)
        .pointer(pointer)
        .cloned()
        .unwrap()
}

/// Why a property does not read a value.
pub(crate) fn refused(property: &str, value: &str) -> String {
    property_of(property).unwrap().translate(value).unwrap_err()
}

#[track_caller]
pub(crate) fn contains(text: &str, needle: &str) {
    assert!(text.contains(needle), "{needle:?} is not in {text:?}");
}
