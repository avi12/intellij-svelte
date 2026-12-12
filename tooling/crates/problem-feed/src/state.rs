//! What stands: the last line of each key, when it raises its problem.

use crate::schema::{Problem, State};

/// The problems `text` (lines of a feed) leaves standing, oldest first. A line that does not
/// parse, such as half a line still being written, is skipped.
///
/// ```
/// let line = r#"{"time":"t","plugin":"p","source":"app","severity":"error","cause":"transient","title":"x","detail":"","state":"raised"}"#;
/// assert_eq!(problem_feed::unresolved(line).len(), 1);
/// ```
pub fn unresolved(text: &str) -> Vec<Problem> {
    let mut standing: Vec<Problem> = Vec::new();
    let lines = text
        .lines()
        .filter_map(|line| serde_json::from_str::<Problem>(line).ok());
    for problem in lines {
        standing.retain(|earlier| !earlier.is_same_key(&problem));
        let is_raised = problem.state == State::Raised;
        if is_raised {
            standing.push(problem);
        }
    }
    standing
}
