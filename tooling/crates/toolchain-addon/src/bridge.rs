//! The typings of a plugin's own classes for the typed bridge.

use napi::Result;
use napi_derive::napi;
use toolchain::bridge;

use crate::answer::answer;

/// `{ modelFile, userModelFile?, classes?, folder, isOverloadPinned }` to how many modules were
/// written.
#[napi]
pub fn write_bridge_typings(request: String) -> Result<String> {
    answer(bridge::write_bridge_typings_json(&request))
}
