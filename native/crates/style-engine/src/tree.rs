//! The engine's mirror of the element tree JavaScript owns: what a selector asks about (a tag, the
//! attributes, the parent, the children in order and the states the host reports), keyed by the
//! native id the renderer gave each element.

use std::collections::HashMap;
use std::sync::Arc;

use serde_json::Value;

use crate::javascript::js_string;
use crate::javascript::number::is_js_space;
use crate::selectors::parts::HostStates;

const CLASS: &str = "class";

/// One element of the tree.
#[derive(Debug, Clone)]
pub(crate) struct Node {
    pub(crate) tag: Arc<str>,
    pub(crate) attributes: HashMap<String, Value>,
    /// The words of the `class` attribute, split once when it is set.
    pub(crate) classes: Vec<String>,
    pub(crate) parent: Option<u32>,
    pub(crate) children: Vec<u32>,
    pub(crate) states: HostStates,
    /// The surface whose content this element is a top element of, `None` when it is not one.
    pub(crate) surface: Option<String>,
}

/// The elements by native id; JavaScript owns the real tree and this one follows it.
#[derive(Debug, Clone, Default)]
pub struct Tree {
    nodes: HashMap<u32, Node>,
    tags: HashMap<String, Arc<str>>,
}

// `String(value ?? "").split(/\s+/u).filter(Boolean)`.
fn classes_of(value: Option<&Value>) -> Vec<String> {
    let text = value.and_then(js_string).unwrap_or_default();
    text.split(is_js_space)
        .filter(|word| !word.is_empty())
        .map(str::to_owned)
        .collect()
}

impl Tree {
    /// An empty tree.
    pub fn new() -> Self {
        Self::default()
    }

    /// Adds an element with no attributes and no parent; an existing id is replaced.
    pub fn create(&mut self, id: u32, tag: &str) {
        let interned = self
            .tags
            .entry(tag.to_owned())
            .or_insert_with(|| Arc::from(tag))
            .clone();
        self.nodes.insert(
            id,
            Node {
                tag: interned,
                attributes: HashMap::new(),
                classes: Vec::new(),
                parent: None,
                children: Vec::new(),
                states: HostStates::default(),
                surface: None,
            },
        );
    }

    /// Whether the tree has the element.
    pub fn contains(&self, id: u32) -> bool {
        self.nodes.contains_key(&id)
    }

    /// Sets an attribute to a JSON value; `false` when there is no such element.
    pub fn set_attribute(&mut self, id: u32, name: &str, value: Value) -> bool {
        let Some(node) = self.nodes.get_mut(&id) else {
            return false;
        };

        let is_class = name == CLASS;
        if is_class {
            node.classes = classes_of(Some(&value));
        }

        node.attributes.insert(name.to_owned(), value);
        true
    }

    /// Takes an attribute away; `false` when there is no such element.
    pub fn remove_attribute(&mut self, id: u32, name: &str) -> bool {
        let Some(node) = self.nodes.get_mut(&id) else {
            return false;
        };

        let is_class = name == CLASS;
        if is_class {
            node.classes.clear();
        }

        node.attributes.remove(name);
        true
    }

    /// Replaces an element's children: each is now its child, and a child it lost has no parent.
    pub fn set_children(&mut self, id: u32, children: Vec<u32>) {
        let Some(node) = self.nodes.get_mut(&id) else {
            return;
        };

        let before = std::mem::replace(&mut node.children, children.clone());
        for lost in before {
            if let Some(child) = self.nodes.get_mut(&lost) {
                let is_ours = child.parent == Some(id);
                if is_ours {
                    child.parent = None;
                }
            }
        }

        for kept in children {
            if let Some(child) = self.nodes.get_mut(&kept) {
                child.parent = Some(id);
                child.surface = None;
            }
        }
    }

    /// Sets an element's parent and children exactly as given, without touching the other
    /// elements: for a tree read from somewhere else, where they may not agree.
    pub fn link(&mut self, id: u32, parent: Option<u32>, children: Vec<u32>) {
        if let Some(node) = self.nodes.get_mut(&id) {
            node.parent = parent;
            node.children = children;
        }
    }

    /// Records the states the host reports for an element.
    pub fn set_states(&mut self, id: u32, states: HostStates) {
        if let Some(node) = self.nodes.get_mut(&id) {
            node.states = states;
        }
    }

    /// Removes an element; its children keep pointing at it until they are removed too.
    pub fn remove(&mut self, id: u32) {
        self.nodes.remove(&id);
    }

    pub(crate) fn node(&self, id: u32) -> Option<&Node> {
        self.nodes.get(&id)
    }

    pub(crate) fn node_mut(&mut self, id: u32) -> Option<&mut Node> {
        self.nodes.get_mut(&id)
    }

    /// The tag of an element.
    pub fn tag(&self, id: u32) -> Option<&str> {
        self.nodes.get(&id).map(|node| &*node.tag)
    }

    /// An attribute whose value is a string.
    pub fn text_attribute(&self, id: u32, name: &str) -> Option<&str> {
        self.nodes.get(&id)?.attributes.get(name)?.as_str()
    }

    /// The element's parent element.
    pub fn parent(&self, id: u32) -> Option<u32> {
        self.nodes.get(&id).and_then(|node| node.parent)
    }

    /// The element's children, in order.
    pub fn children(&self, id: u32) -> &[u32] {
        self.nodes.get(&id).map_or(&[], |node| &node.children)
    }

    /// The top element above an element (the element itself when it has no parent).
    pub fn top_of(&self, id: u32) -> u32 {
        let mut top = id;
        while let Some(parent) = self.parent(top) {
            top = parent;
        }

        top
    }
}
