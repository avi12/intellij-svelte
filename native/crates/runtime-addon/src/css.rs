//! What the build, `matchMedia` and the editor catalog ask of the style engine, with no tree.

#![expect(
    clippy::needless_pass_by_value,
    reason = "a JavaScript value reaches Rust only as an owned one"
)]

use napi::Error;
use napi::Result;
use napi_derive::napi;
use style_engine::environment::HostEnvironment;
use style_engine::{media, stylesheet, values};

use crate::read;

/// What the engine understands, as JSON.
#[napi]
pub fn css_registry() -> Result<String> {
    serde_json::to_string(&values::registry())
        .map_err(|error| Error::from_reason(error.to_string()))
}

/// Why the host does nothing with a declaration, `null` when it may work.
#[napi]
#[must_use]
pub fn declaration_problem(property: String, value: String) -> Option<String> {
    values::explain_declaration(&property, &value)
}

/// A declaration and where it is written.
#[napi(object)]
pub struct DeclarationInput {
    /// The file.
    pub file: String,
    /// The selector of the rule.
    pub selector: String,
    /// The property.
    pub property: String,
    /// Its value.
    pub value: String,
}

/// The build's warning for a declaration, `null` when the host understands it.
#[napi]
#[must_use]
pub fn declaration_warning(input: DeclarationInput) -> Option<String> {
    stylesheet::declaration_warning(&input.file, &input.selector, &input.property, &input.value)
}

/// What a stylesheet's check reads.
#[napi(object)]
pub struct StylesheetInput {
    /// The file, named in every warning.
    pub file: String,
    /// The stylesheet's text.
    pub css: String,
    /// Whether it is a component's `<style>`.
    pub is_scoped: bool,
}

/// What a stylesheet's check found.
#[napi(object)]
pub struct StylesheetCheck {
    /// The scope class the component's instances carry, absent for a global file.
    pub scope: Option<String>,
    /// What the host skips.
    pub warnings: Vec<String>,
    /// The declarations it would drop, absent when there are none: a running dev process whose
    /// schema predates the field still reads a clean stylesheet from a swapped-in addon.
    pub errors: Option<Vec<String>>,
}

/// Reads a stylesheet for the build.
#[napi]
#[must_use]
pub fn check_stylesheet(input: StylesheetInput) -> StylesheetCheck {
    let scope = input
        .is_scoped
        .then(|| stylesheet::scope_class_of(&input.file));
    let found = stylesheet::stylesheet_problems(&input.css, &input.file, scope.as_deref());
    StylesheetCheck {
        scope,
        warnings: found.warnings,
        errors: Some(found.errors).filter(|errors| !errors.is_empty()),
    }
}

/// One `@import` of a stylesheet.
#[napi(object)]
pub struct StylesheetImport {
    /// What it names, as written.
    pub specifier: String,
    /// The at-rules around the imported rules, the outermost first: `@layer base`, `@media print`.
    pub conditions: Vec<String>,
}

/// The `@import`s of a stylesheet, and its text without them.
#[napi(object)]
pub struct StylesheetImports {
    /// The imports, in order.
    pub imports: Vec<StylesheetImport>,
    /// The text without them.
    pub css: String,
}

/// Reads the `@import`s of a stylesheet for the build.
#[napi]
#[must_use]
pub fn stylesheet_imports(css: String) -> StylesheetImports {
    let (imports, css) = stylesheet::imports_of(&css);
    StylesheetImports {
        imports: imports
            .into_iter()
            .map(|import| StylesheetImport {
                specifier: import.specifier,
                conditions: import.conditions,
            })
            .collect(),
        css,
    }
}

/// What a media query answers.
#[napi(object)]
pub struct MediaAnswer {
    /// Whether the query matches.
    pub is_matching: bool,
    /// The features asked that the host cannot answer.
    pub unanswered: Vec<String>,
}

/// Asks a media query of the theme and the host's `environmentChanged` payload (JSON).
#[napi]
pub fn match_media(
    query: String,
    is_dark: bool,
    environment: Option<String>,
) -> Result<MediaAnswer> {
    let host = environment
        .map(|json| read::<HostEnvironment>(&json, "the environment"))
        .transpose()?;
    let (is_matching, unanswered) = media::match_media(&query, is_dark, host.as_ref());
    Ok(MediaAnswer {
        is_matching,
        unanswered: unanswered.into_iter().map(str::to_owned).collect(),
    })
}
