//! Every property the engine reads and what translates it, one file per area, with what each accepts
//! and does beside it.

macro_rules! sized {
    ($key:expr) => {
        plain(&[$key], Translator::Size($key, None))
    };
    ($key:expr, $percent:expr) => {
        plain(&[$key, $percent], Translator::Size($key, Some($percent)))
    };
}

macro_rules! spaced {
    ($spacing:ident, $($key:expr),+) => {
        plain(&[$($key),+], Translator::Sides(Spacing::$spacing, &[$($key),+]))
    };
}

mod anchors;
mod backgrounds;
mod borders;
pub(crate) mod cascade;
mod columns;
mod effects;
mod interaction;
mod layout;
mod motion;
mod pictures;
mod placement;
pub(crate) mod text;

use crate::values::properties::Property;
use std::collections::HashMap;
use std::sync::LazyLock;

/// Names that accept and do the same, what they accept, and what they do: a row of the guide's table.
pub(crate) type DocRow = (&'static [&'static str], &'static str, &'static str);

/// Properties of web CSS that no native IDE surface can have, and why: a stylesheet that has one is warned about and
/// still builds.
pub(crate) type ImpossibleRow = (&'static [&'static str], &'static str);

pub(crate) static PROPERTIES: LazyLock<HashMap<&'static str, Property>> = LazyLock::new(|| {
    [
        layout::ROWS,
        placement::ROWS,
        columns::ROWS,
        anchors::ROWS,
        backgrounds::ROWS,
        borders::ROWS,
        effects::ROWS,
        pictures::ROWS,
        text::ROWS,
        motion::ROWS,
        interaction::ROWS,
        cascade::ROWS,
    ]
    .into_iter()
    .flatten()
    .copied()
    .collect()
});

/// What every property accepts and does, in the order the guide's table lists them.
pub(crate) fn docs() -> impl Iterator<Item = &'static DocRow> {
    [
        layout::DOCS,
        placement::DOCS,
        columns::DOCS,
        anchors::DOCS,
        backgrounds::DOCS,
        borders::DOCS,
        effects::DOCS,
        pictures::DOCS,
        text::DOCS,
        motion::DOCS,
        interaction::DOCS,
        cascade::DOCS,
    ]
    .into_iter()
    .flatten()
}

/// Every property that cannot work here.
pub(crate) fn impossible() -> impl Iterator<Item = &'static ImpossibleRow> {
    [
        layout::IMPOSSIBLE,
        placement::IMPOSSIBLE,
        columns::IMPOSSIBLE,
        anchors::IMPOSSIBLE,
        backgrounds::IMPOSSIBLE,
        borders::IMPOSSIBLE,
        effects::IMPOSSIBLE,
        pictures::IMPOSSIBLE,
        text::IMPOSSIBLE,
        motion::IMPOSSIBLE,
        interaction::IMPOSSIBLE,
    ]
    .into_iter()
    .flatten()
}
