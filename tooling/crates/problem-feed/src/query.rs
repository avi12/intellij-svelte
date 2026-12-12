//! What a reader asks: the problems that stand now, and the feed to follow for new ones.

use std::io;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use crate::feed::{machine_feed, plugin_feed};
use crate::schema::Problem;
use crate::state::unresolved;
use crate::store::{read as read_feed, rotated_file};

/// Which problems to read.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Query {
    /// The plugin's folder; with `is_all`, ignored.
    pub root: PathBuf,
    /// Every plugin's, from the machine's feed.
    pub is_all: bool,
    /// Only problems raised at or after this time, as the feed writes it.
    pub since: Option<String>,
}

/// The problems that stand, and where new lines appear.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Answer {
    /// The feed read, which a follower tails.
    pub file: PathBuf,
    /// The problems that stand, oldest first.
    pub problems: Vec<Problem>,
}

/// The problems that stand in the feed `query` names.
///
/// # Errors
///
/// When the feed cannot be read, or the machine's is asked for without a home folder.
pub fn read(query: &Query) -> io::Result<Answer> {
    let file = if query.is_all {
        machine_feed().ok_or_else(|| {
            io::Error::new(
                io::ErrorKind::NotFound,
                "no home folder holds the machine's problem feed",
            )
        })?
    } else {
        plugin_feed(&query.root)
    };
    let problems = standing(&file)?
        .into_iter()
        .filter(|problem| {
            query
                .since
                .as_deref()
                .is_none_or(|since| problem.time.as_str() >= since)
        })
        .collect();
    Ok(Answer { file, problems })
}

/// What stands in `file`. A rotation carries what stands into the new file, but a reader may come
/// between its two steps, when only the moved file holds it.
fn standing(file: &Path) -> io::Result<Vec<Problem>> {
    let text = read_feed(file)?;
    if text.is_empty() {
        return Ok(unresolved(&read_feed(&rotated_file(file))?));
    }
    Ok(unresolved(&text))
}
