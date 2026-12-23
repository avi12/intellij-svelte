//! The order of the cascade layers: that of their first mention, a layer's own rules after those of
//! the layers inside it.

use std::collections::HashMap;

use indexmap::IndexMap;

use crate::stylesheet::Stylesheet;

const SEPARATOR: char = '.';
const ANONYMOUS: &str = "anonymous-";

#[derive(Debug, Default)]
struct Layer {
    inner: IndexMap<String, Layer>,
}

impl Layer {
    fn mention(&mut self, name: &str) {
        let mut current = self;
        for part in name.split(SEPARATOR) {
            current = current.inner.entry(part.to_owned()).or_default();
        }
    }

    fn number(&self, outer: &str, ranks: &mut HashMap<String, usize>) {
        for (part, layer) in &self.inner {
            let name = if outer.is_empty() {
                part.clone()
            } else {
                format!("{outer}{SEPARATOR}{part}")
            };
            layer.number(&name, ranks);
            let rank = ranks.len();
            ranks.insert(name, rank);
        }
    }
}

// A layer without a name is one of its own, not that of another file.
fn full_name(i_sheet: usize, name: &str) -> String {
    let parts: Vec<String> = name
        .split(SEPARATOR)
        .map(|part| {
            if part.starts_with(ANONYMOUS) {
                format!("{i_sheet}:{part}")
            } else {
                part.to_owned()
            }
        })
        .collect();
    parts.join(".")
}

/// The place of every layer in the cascade, the weakest first.
#[derive(Debug, Default)]
pub(crate) struct LayerOrder {
    ranks: HashMap<String, usize>,
}

impl LayerOrder {
    pub(crate) fn new<'a>(sheets: impl Iterator<Item = &'a Stylesheet>) -> Self {
        let mut root = Layer::default();
        for (i_sheet, sheet) in sheets.enumerate() {
            for name in &sheet.layers {
                root.mention(&full_name(i_sheet, name));
            }
        }

        let mut order = Self::default();
        root.number("", &mut order.ranks);
        order
    }

    /// The rank of a layer a sheet names.
    pub(crate) fn rank(&self, i_sheet: usize, name: &str) -> usize {
        self.ranks
            .get(&full_name(i_sheet, name))
            .copied()
            .unwrap_or(0)
    }
}
