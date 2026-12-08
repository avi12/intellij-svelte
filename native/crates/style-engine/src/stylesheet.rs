//! Stylesheets: read once into rules, layers and keyframes.

mod declarations;
mod parse;
mod places;
mod scope;
mod warnings;

pub use crate::media::ContainerQuery;
pub use declarations::{parse_declarations, Declaration};
pub use parse::{parse_stylesheet, Keyframe, Rule, ScopeBounds, Stylesheet};
pub use scope::{scope_class_of, scope_selector_list};
pub use warnings::{declaration_warning, stylesheet_problems, StylesheetProblems};
