//! A language's grammar compiled into the host's tables.

use napi::Result;
use napi_derive::napi;
use toolchain::grammar;

use crate::answer::answer;

/// `{ key, grammar }` to the tables.
#[napi]
pub fn compile_grammar(input: String) -> Result<String> {
    answer(grammar::compile_json(&input))
}
