//! Where a compiler line points: `path:6:10 - error TS2307: ...` or `path(6,10): error TS2307: ...`.

const LOCATION_PARTS: usize = 3;

/// A place in a file a problem names.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Location {
    /// The file, as the compiler wrote it.
    pub file: String,
    /// Its line, from 1.
    pub line: Option<u32>,
    /// Its column, from 1.
    pub column: Option<u32>,
}

fn is_number(text: &str) -> bool {
    !text.is_empty() && text.bytes().all(|byte| byte.is_ascii_digit())
}

/// The place one word of a compiler line names, if it is one.
fn word_location(word: &str) -> Option<Location> {
    if let Some((file, place)) = word.split_once('(') {
        let place = place.trim_end_matches(['.', ':']).trim_end_matches(')');
        let mut numbers = place.split(',');
        let line = numbers.next()?;
        let column = numbers.next().unwrap_or("1");
        let is_place = is_number(line) && is_number(column) && numbers.next().is_none();
        return (is_place && !file.is_empty()).then(|| Location {
            file: file.to_owned(),
            line: line.parse().ok(),
            column: column.parse().ok(),
        });
    }
    let mut parts = word.trim_end_matches(':').rsplitn(LOCATION_PARTS, ':');
    let column = parts.next()?;
    let line = parts.next()?;
    let file = parts.next()?;
    let is_place = is_number(column) && is_number(line) && !file.is_empty();
    is_place.then(|| Location {
        file: file.to_owned(),
        line: line.parse().ok(),
        column: column.parse().ok(),
    })
}

/// The first place the first line of `text` names.
///
/// ```
/// let found = problem_feed::locate("src/a.ts:6:10 - error TS2307: Cannot find module");
/// assert_eq!(found.map(|place| place.file).as_deref(), Some("src/a.ts"));
/// ```
pub fn locate(text: &str) -> Option<Location> {
    text.lines()
        .find(|line| !line.trim().is_empty())?
        .split_whitespace()
        .find_map(word_location)
}

/// The compiler's code of the error on the first line of `text`, such as `TS2307`.
///
/// ```
/// assert_eq!(problem_feed::error_code("a.ts(1,2): error TS2307: x").as_deref(), Some("TS2307"));
/// ```
pub fn error_code(text: &str) -> Option<String> {
    let line = text.lines().find(|line| !line.trim().is_empty())?;
    let mut words = line.split_whitespace();
    words.find(|word| word.trim_end_matches(':') == "error")?;
    let code = words.next()?.trim_end_matches(':');
    let letters = code.trim_end_matches(|character: char| character.is_ascii_digit());
    let is_code = !letters.is_empty()
        && letters.len() < code.len()
        && letters.bytes().all(|byte| byte.is_ascii_uppercase());
    is_code.then(|| code.to_owned())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn place(file: &str, line: u32, column: u32) -> Location {
        Location {
            file: file.to_owned(),
            line: Some(line),
            column: Some(column),
        }
    }

    #[test]
    fn both_compiler_forms_are_located() {
        let colon = "src/app/surround.ts:6:10 - error TS2305: Module x has no export y";
        assert_eq!(locate(colon), Some(place("src/app/surround.ts", 6, 10)));
        assert_eq!(
            locate("a/b.ts(6,10): error TS1"),
            Some(place("a/b.ts", 6, 10))
        );
        assert_eq!(
            locate(r"C:\a\b.kt:12:3: error"),
            Some(place(r"C:\a\b.kt", 12, 3))
        );
        assert_eq!(
            locate("e: file.kt:4:2 Unresolved"),
            Some(place("file.kt", 4, 2))
        );
    }

    #[test]
    fn a_line_without_a_place_has_none() {
        assert_eq!(locate("Could not resolve x"), None);
        assert_eq!(locate("see http://host:8080/x"), None);
        assert_eq!(locate(""), None);
    }

    #[test]
    fn the_code_follows_the_word_error() {
        assert_eq!(
            error_code("a.ts:1:2 - error TS2307: x").as_deref(),
            Some("TS2307")
        );
        assert_eq!(error_code("error: no code here"), None);
        assert_eq!(error_code("a.ts:1:2 - warning TS1: x"), None);
    }
}
