//! Build-time extension planning: which extension points an extension can be
//! written for, the Kotlin class and `plugin.xml` line of each extension, and
//! the typings of every point, all from the metadata model of an IDE build.
//!
//! The model is read once into an [`ExtensionModel`]; each entry takes and gives
//! JSON in the shapes the TypeScript build uses, so a napi addon can expose it.

pub(crate) mod jvm;
mod model;
#[cfg(test)]
mod parity;
mod plan;
mod policy;
mod shape;
mod surface;
mod text;
mod typings;

use serde::Deserialize;

use crate::metadata::Model;
use model::IndexedModel;
use plan::{plan_extension, PointRules, RawExtension};
use typings::render_extension_typings;
use typings::sample::{dummy_attributes, plan_sample, CatalogEntry};

/// Why an entry failed: input that is not the JSON it expects, or an extension that cannot be built (the message
/// names the extension, the point and the fix, as the TypeScript build words it).
#[derive(Debug, thiserror::Error)]
pub enum ExtensionError {
    /// The input was not the JSON the entry expects.
    #[error("{0}")]
    Json(#[from] serde_json::Error),
    /// The extension cannot be built.
    #[error("{0}")]
    Refused(String),
}

/// `planExtension`'s input: the extension as its file gives it (a method given as a function is
/// `{ "$function": true }`), its id, the config's rules, and whether it is a real extension file.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct PlanRequest {
    extension: RawExtension,
    id: String,
    #[serde(default)]
    rules: Option<PointRules>,
    is_strict: bool,
}

/// `planSample`'s input: how many classes to build (every point of the model when left out), and the catalog whose
/// working points are always in.
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct SampleRequest {
    #[serde(default)]
    count: Option<usize>,
    catalog: Vec<CatalogEntry>,
    #[serde(default)]
    rules: Option<PointRules>,
}

/// The metadata model of one IDE build (`model.json`), indexed with every signature read once.
#[derive(Debug)]
pub struct ExtensionModel(IndexedModel);

impl ExtensionModel {
    /// Indexes a model already read.
    pub fn new(model: Model) -> Self {
        Self(IndexedModel::new(model))
    }

    /// Reads `model.json`.
    ///
    /// ```
    /// let model = toolchain::extensions::ExtensionModel::from_json(r#"{"build":"XX-1","extensionPoints":[],"types":[]}"#)?;
    /// assert!(model.render_typings().contains("XX-1"));
    /// # Ok::<(), toolchain::extensions::ExtensionError>(())
    /// ```
    pub fn from_json(model_json: &str) -> Result<Self, ExtensionError> {
        Ok(Self::new(serde_json::from_str(model_json)?))
    }

    /// Plans one extension: `{ extension, id, rules?, isStrict }` in, the planned extension (`id`, `point`,
    /// `dependency`, `className`, `kotlin: { path, text }`, `xml`, `shapes`) out.
    pub fn plan_extension(&self, request_json: &str) -> Result<String, ExtensionError> {
        let request: PlanRequest = serde_json::from_str(request_json)?;
        let rules = request.rules.unwrap_or_default();
        let planned = plan_extension(
            &self.0,
            &request.extension,
            &request.id,
            &rules,
            request.is_strict,
        )
        .map_err(ExtensionError::Refused)?;
        Ok(serde_json::to_string(&planned)?)
    }

    /// The attributes a point cannot do without, with placeholder values, to plan it without an extension file.
    pub fn dummy_attributes(&self, point: &str) -> Result<String, ExtensionError> {
        Ok(serde_json::to_string(&dummy_attributes(&self.0, point))?)
    }

    /// The text of `generated/extension-points.ts` for this model.
    pub fn render_typings(&self) -> String {
        render_extension_typings(&self.0)
    }

    /// Plans a sample of the model's points: `{ count, catalog }` in, the sample results (`point`, `category`, and
    /// `planned` or `reason`) out.
    pub fn plan_sample(&self, request_json: &str) -> Result<String, ExtensionError> {
        let request: SampleRequest = serde_json::from_str(request_json)?;
        let rules = request.rules.unwrap_or_default();
        Ok(serde_json::to_string(&plan_sample(
            &self.0,
            request.count,
            &request.catalog,
            &rules,
        ))?)
    }
}
