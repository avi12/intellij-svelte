//! The hash of everything `prepare` reads.

use napi::Result;
use napi_derive::napi;

use crate::answer::answer;

/// `{ root, flags, ide?, watched, runtime, frameworkRoot }` to the key, or `null` for no skipping.
#[napi]
pub fn prepare_key(request: String) -> Result<String> {
    answer(toolchain::prepare_key::prepare_key(&request))
}
