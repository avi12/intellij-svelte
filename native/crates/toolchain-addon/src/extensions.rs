//! Extension planning over one IDE build's metadata model.

use napi::Result;
use napi_derive::napi;
use toolchain::extensions;

use crate::answer::answer;

/// The model of one IDE build, indexed once and planned from many times.
#[napi]
pub struct ExtensionModel {
    model: extensions::ExtensionModel,
}

#[napi]
impl ExtensionModel {
    /// Reads `model.json`.
    #[napi(constructor)]
    pub fn new(model_json: String) -> Result<Self> {
        let model = answer(extensions::ExtensionModel::from_json(&model_json))?;
        Ok(Self { model })
    }

    /// `{ extension, id, rules?, isStrict }` to the planned extension.
    #[napi]
    pub fn plan_extension(&self, request: String) -> Result<String> {
        answer(self.model.plan_extension(&request))
    }

    /// The text of the generated typings.
    #[napi]
    #[must_use]
    pub fn render_typings(&self) -> String {
        self.model.render_typings()
    }

    /// `{ count, catalog }` to the sample results.
    #[napi]
    pub fn plan_sample(&self, request: String) -> Result<String> {
        answer(self.model.plan_sample(&request))
    }

    /// The placeholder attributes a point is planned with when no extension file gives any.
    #[napi]
    pub fn dummy_attributes(&self, point: String) -> Result<String> {
        answer(self.model.dummy_attributes(&point))
    }
}
