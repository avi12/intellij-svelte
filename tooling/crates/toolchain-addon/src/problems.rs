//! The problem feed of `dev`, read from JavaScript.

use napi::Result;
use napi_derive::napi;

use crate::answer::answer;

/// `{ root, isAll, since? }` to `{ file, problems }`: the problems that stand in the feed.
#[napi]
pub fn read_problems(input: String) -> Result<String> {
    let query = answer(serde_json::from_str(&input))?;
    let found = answer(problem_feed::read(&query))?;
    answer(serde_json::to_string(&found))
}
