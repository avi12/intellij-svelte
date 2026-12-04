//! The build-time theme resolution of intellij-svelte, ported from `src/theme/` with output
//! identical to it: a theme's options become the `.theme.json` and editor colour scheme the IDE
//! loads. Each step has a typed function and a JSON-in, JSON-out one in [`entry`].

pub mod entry;
mod error;
pub mod jar;
mod json;
mod keys;
mod model;
pub mod options;
mod render;
mod resolve;
mod stylesheet;

pub use error::{Error, Result};
pub use json::{JsObject, Object};
pub use model::{ResolvedAttribute, ResolvedScheme, ResolvedTheme, ThemeResource};
pub use render::{render_scheme_xml, render_theme_json};
pub use resolve::{resolve_themes, ThemeRequest};
pub use stylesheet::{read_theme_style, ThemeStyle};
