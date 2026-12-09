//! The operations the renderer applies to the tree, validated as the TypeScript `opSchema` does.

use serde::Deserialize;
use serde_json::Value;

use crate::model::schema::Name;

/// One change of the element tree. `Surface` says which elements are a shown surface's content.
#[derive(Debug, Clone, Deserialize)]
#[serde(tag = "op", rename_all = "lowercase", deny_unknown_fields)]
pub enum Operation {
    /// A new element.
    Create {
        /// Its native id.
        id: u32,
        /// Its tag.
        tag: Name,
    },
    /// Sets an attribute.
    Set {
        /// The element.
        id: u32,
        /// The attribute.
        name: Name,
        /// Any JSON value.
        value: Value,
    },
    /// Takes an attribute away.
    Unset {
        /// The element.
        id: u32,
        /// The attribute.
        name: Name,
    },
    /// Replaces an element's child elements.
    Children {
        /// The element.
        id: u32,
        /// The children, in order.
        children: Vec<u32>,
    },
    /// Replaces a surface's top elements.
    Surface {
        /// The surface.
        surface: Name,
        /// The elements, in order.
        children: Vec<u32>,
    },
    /// The host is asked for an event; the engine ignores it.
    Listen {
        /// The element.
        id: u32,
        /// The event.
        event: Name,
    },
    /// The host no longer needs an event; the engine ignores it.
    Unlisten {
        /// The element.
        id: u32,
        /// The event.
        event: Name,
    },
    /// The element is gone.
    Dispose {
        /// The element.
        id: u32,
    },
}
