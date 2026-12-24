//! Query containers: what an element answers for the `@container` rules of those inside it.

use std::collections::HashMap;
use std::sync::Arc;

use crate::cascade::{BoxSize, ComputedStyle, Input};
use crate::javascript::object::{JsObject, WireValue};
use crate::media::{Asked, Needs, StyleSource};
use crate::stylesheet::ContainerQuery;
use crate::values::keys::engine;
use crate::values::units::Units;

const INLINE_SIZE: &str = "inline-size";
const SIZE: &str = "size";
const SCROLL_STATE: &str = "scroll-state";

/// Which sizes of a container can be asked.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum Containment {
    /// None: only its name and its style.
    #[default]
    Normal,
    /// Its width.
    InlineSize,
    /// Its width and its height.
    Size,
}

/// The style a container answers `style()` with.
#[derive(Debug, Clone, Default)]
pub struct ContainerStyle {
    custom: HashMap<String, String>,
    wire: JsObject,
}

/// An element that `@container` below it can ask.
#[derive(Debug, Clone)]
pub struct ContainerRef {
    /// The element's native id.
    pub id: u32,
    /// Its `container-name`s.
    pub names: Vec<String>,
    /// Which of its sizes can be asked.
    pub containment: Containment,
    /// `scroll-state`: whether where it is scrolled can be asked.
    pub is_scroll_state: bool,
    /// What a relative length in a query of it counts in.
    pub units: Units,
    /// Its style, kept where a stylesheet asks one.
    pub style: Option<Arc<ContainerStyle>>,
}

impl ContainerRef {
    /// Whether the host is asked for its size.
    pub fn is_sized(&self) -> bool {
        self.containment != Containment::Normal
    }

    fn can_answer(&self, needs: Needs) -> bool {
        let has_width = !needs.size.is_width || self.is_sized();
        let has_height = !needs.size.is_height || self.containment == Containment::Size;
        let has_scroll = !needs.is_scroll || self.is_scroll_state;
        let has_style = !needs.is_style || self.style.is_some();
        has_width && has_height && has_style && has_scroll
    }

    /// Its size, when it is one a query or a unit can ask for and the host has reported it.
    pub(crate) fn size(&self, sizes: &HashMap<u32, BoxSize>) -> Option<BoxSize> {
        sizes.get(&self.id).copied().filter(|_| self.is_sized())
    }
}

/// The container an element is, `None` when nothing can ask it.
pub(crate) fn own_container(
    style: &ComputedStyle,
    input: &Input<'_>,
    units: Units,
) -> Option<ContainerRef> {
    let text = |key: &str| match style.engine_keys.get(key) {
        Some(WireValue::Text(text)) => Some(text.as_str()),
        _ => None,
    };
    let kinds = text(engine::CONTAINER_TYPE).unwrap_or_default();
    let has_kind = |wanted: &str| kinds.split(' ').any(|kind| kind == wanted);
    let containment = if has_kind(SIZE) {
        Containment::Size
    } else if has_kind(INLINE_SIZE) {
        Containment::InlineSize
    } else {
        Containment::Normal
    };
    let names: Vec<String> = text(engine::CONTAINER_NAME)
        .into_iter()
        .flat_map(|names| names.split(' '))
        .map(str::to_owned)
        .collect();
    let has_queries = input.rules.has_style_queries();
    let is_scroll_state = has_kind(SCROLL_STATE);
    let is_typed = containment != Containment::Normal || is_scroll_state;
    let is_asked = is_typed || !names.is_empty() || has_queries;
    is_asked.then(|| ContainerRef {
        id: input.container_id,
        names,
        containment,
        is_scroll_state,
        units,
        style: has_queries.then(|| {
            Arc::new(ContainerStyle {
                custom: style.custom.clone(),
                wire: style.wire.clone(),
            })
        }),
    })
}

/// Whether the nearest container that can answer a query matches it.
pub(crate) fn is_container_matching(
    query: &ContainerQuery,
    containers: &[ContainerRef],
    input: &Input<'_>,
    unanswered: &mut Vec<&'static str>,
) -> bool {
    let found = containers.iter().find(|candidate| {
        let is_named = query
            .name
            .as_ref()
            .is_none_or(|name| candidate.names.contains(name));
        is_named && candidate.can_answer(query.needs)
    });
    let Some(container) = found else {
        return false;
    };

    let size = container.size(input.sizes);
    let is_size_asked = query.needs.size.is_width || query.needs.size.is_height;
    let is_waiting = is_size_asked && size.is_none();
    if is_waiting {
        return false;
    }

    let mut environment = input.environment.clone();
    if let Some(BoxSize { width, height }) = size {
        environment.width = width;
        environment.height = height;
    }

    let style = container.style.as_deref();
    let custom = |name: &str| style.and_then(|style| style.custom.get(name)).cloned();
    let source = StyleSource {
        custom: &custom,
        wire: style.map(|style| &style.wire),
        units: &container.units,
        is_dark: environment.is_dark,
    };
    let asked = Asked {
        environment: &environment,
        units: Some(&container.units),
        style: Some(&source),
        states: input
            .tree
            .node(container.id)
            .map_or_default(|node| node.states),
    };
    query.test.holds(&asked, unanswered)
}
