//! What a child printed, cut down to what the console needs.

const LAST_LINES: usize = 12;

/// The cause Gradle printed under "What went wrong", or the last lines it printed.
fn what_went_wrong(output: &str) -> String {
    let cause = output
        .split_once("* What went wrong:")
        .and_then(|(_, rest)| rest.split_once("* Try:"))
        .map(|(cause, _)| cause.trim().to_owned());
    cause.unwrap_or_else(|| {
        let lines: Vec<&str> = output.trim().lines().collect();
        let first = lines.len().saturating_sub(LAST_LINES);
        lines.into_iter().skip(first).collect::<Vec<_>>().join("\n")
    })
}

fn after_digits(text: &str) -> &str {
    text.trim_start_matches(|found: char| found.is_ascii_digit())
}

/// `File.kt:line message` of one `e:` line of Gradle's output.
fn compile_error(line: &str) -> Option<String> {
    let (path, after) = line.strip_prefix("e: ")?.split_once(".kt:")?;
    let (number, mut message) = after.split_at_checked(after.len() - after_digits(after).len())?;
    if number.is_empty() {
        return None;
    }
    // The column, when there is one
    if let Some(column) = message.strip_prefix(':') {
        let rest = after_digits(column);
        let has_column = rest.len() < column.len();
        if has_column {
            message = rest;
        }
    }
    let message = message.strip_prefix(':').unwrap_or(message).trim_start();
    let file = path.rsplit(['/', '\\']).next()?;
    Some(format!("{file}.kt:{number} {message}"))
}

/// The Kotlin compile errors in Gradle's output.
fn compile_errors(output: &str) -> Vec<String> {
    output.lines().filter_map(compile_error).collect()
}

/// What to say of a failed Gradle build.
pub(crate) fn gradle_failure(output: &str) -> String {
    let errors = compile_errors(output);
    if errors.is_empty() {
        return what_went_wrong(output);
    }
    errors.join("\n")
}

/// Why a `prepare` child failed: its message and the frame that raised it, without the rest of the
/// stack, which would push the message out of a short report.
pub(crate) fn prepare_failure(output: &str) -> String {
    let mut has_frame = false;
    let kept: Vec<&str> = output
        .trim()
        .lines()
        .filter(|line| {
            let trimmed = line.trim_start();
            let is_frame = trimmed.len() < line.len() && trimmed.starts_with("at ");
            let is_first = is_frame && !has_frame;
            has_frame |= is_frame;
            let is_trailer = line.starts_with("Node.js v");
            (!is_frame || is_first) && !is_trailer
        })
        .collect();
    kept.join("\n").trim().to_owned()
}

/// What Kotlin's incremental compiler prints when a cache it keeps between builds went missing
/// under it (two Gradle runs, or a run cut short): a fresh compile of the same sources passes.
const STALE_KOTLIN_CACHE: [&str; 2] = ["classpath-snapshot", "does not exist"];

/// The folder of the host's build that holds Kotlin's incremental caches.
pub(crate) const KOTLIN_CACHES: &str = "build/kotlin";

/// Whether a Gradle run failed only on a stale incremental Kotlin cache, which clearing
/// `KOTLIN_CACHES` and running again fixes.
pub(crate) fn is_stale_kotlin_cache(output: &str) -> bool {
    output
        .lines()
        .any(|line| STALE_KOTLIN_CACHE.iter().all(|part| line.contains(part)))
}

#[cfg(test)]
mod tests {
    use crate::build::output::*;

    #[test]
    fn a_kotlin_compile_error_is_read_as_file_and_line() {
        let output =
            "e: file:///C:/x/src/main/kotlin/Foo.kt:12:5 Unresolved reference 'bar'\nBUILD FAILED";
        assert_eq!(
            compile_errors(output),
            ["Foo.kt:12 Unresolved reference 'bar'"]
        );
    }

    #[test]
    fn a_failed_prepare_keeps_the_message_and_one_frame() {
        let output = "Error: no key\n    at a (f.js:1:1)\n    at b (f.js:2:1)\n\nNode.js v26.13.1";
        assert_eq!(
            prepare_failure(output),
            "Error: no key\n    at a (f.js:1:1)"
        );
    }

    #[test]
    fn a_failure_without_compile_errors_says_what_went_wrong() {
        let output = "x\n* What went wrong:\nBoom\n\n* Try:\ny";
        assert_eq!(gradle_failure(output), "Boom");
    }

    #[test]
    fn a_missing_kotlin_classpath_snapshot_is_a_stale_cache() {
        let output = "e: java.io.FileNotFoundException: C:/h/build/kotlin/compileKotlin/classpath-snapshot/shrunk-classpath-snapshot.bin does not exist";
        assert!(is_stale_kotlin_cache(output));
        assert!(!is_stale_kotlin_cache(
            "e: Foo.kt:3:1 Unresolved reference: bar"
        ));
        assert!(!is_stale_kotlin_cache("Foo.kt does not exist"));
    }
}
