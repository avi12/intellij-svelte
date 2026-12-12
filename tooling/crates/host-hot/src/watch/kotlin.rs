//! A Kotlin file with what the compiler ignores taken away, so an edit of a comment or of the
//! layout is no edit: it produces no class change, and rebuilding for it costs a prepare, a Gradle
//! run and a swap for nothing.

use std::iter::Peekable;
use std::str::Chars;

/// The quotes that open and close a raw string.
const RAW_QUOTES: usize = 3;

type Source<'text> = Peekable<Chars<'text>>;

/// Where the scanner is: in code, whose `{ }` are counted so a template's end is found, or inside
/// a string, whose `${ }` holds code again.
enum Mode {
    Code { braces: usize },
    String { is_raw: bool },
}

/// The whitespace run being collected: one newline or space stands for all of it.
#[derive(Default)]
struct Gap {
    is_open: bool,
    has_newline: bool,
}

impl Gap {
    fn add(&mut self, has_newline: bool) {
        self.is_open = true;
        self.has_newline |= has_newline;
    }

    fn flush(&mut self, out: &mut String) {
        let is_written = self.is_open && !out.is_empty();
        if is_written {
            out.push(if self.has_newline { '\n' } else { ' ' });
        }
        *self = Self::default();
    }
}

/// Whether the next character is `wanted`, without taking it.
fn is_next(chars: &mut Source<'_>, wanted: char) -> bool {
    chars.peek() == Some(&wanted)
}

/// Copies up to and including `end`, skipping what `\` escapes.
fn copy_until(chars: &mut Source<'_>, end: char, out: &mut String) {
    while let Some(next) = chars.next() {
        out.push(next);
        let is_escape = next == '\\';
        if is_escape {
            out.extend(chars.next());
            continue;
        }
        let is_end = next == end;
        if is_end {
            return;
        }
    }
}

/// Skips a block comment after its `/*`, nested ones included; whether it held a newline.
fn skip_block(chars: &mut Source<'_>) -> bool {
    let mut depth = 1_usize;
    let mut has_newline = false;
    while let Some(next) = chars.next() {
        match next {
            '/' if is_next(chars, '*') => {
                chars.next();
                depth += 1;
            }
            '*' if is_next(chars, '/') => {
                chars.next();
                depth -= 1;
                let is_closed = depth == 0;
                if is_closed {
                    break;
                }
            }
            '\n' => has_newline = true,
            _ => {}
        }
    }
    has_newline
}

/// A `'` opened a character literal, whose closing `'` may follow an escape.
fn copy_char_literal(chars: &mut Source<'_>, out: &mut String) {
    out.push('\'');
    let Some(first) = chars.next() else {
        return;
    };
    out.push(first);
    let is_escape = first == '\\';
    if is_escape {
        out.extend(chars.next());
    }
    copy_until(chars, '\'', out);
}

/// After an opening `"`: whether a string follows, and if so whether it is raw (`"""`). The empty
/// string `""` is whole already.
fn open_string(chars: &mut Source<'_>, out: &mut String) -> Option<bool> {
    out.push('"');
    if !is_next(chars, '"') {
        return Some(false);
    }
    chars.next();
    out.push('"');
    if !is_next(chars, '"') {
        return None;
    }
    chars.next();
    out.push('"');
    Some(true)
}

/// Takes the character inside a string, and whether the string ended or a template opened.
fn string_step(next: char, is_raw: bool, chars: &mut Source<'_>, out: &mut String) -> Step {
    out.push(next);
    let is_escape = next == '\\' && !is_raw;
    if is_escape {
        out.extend(chars.next());
        return Step::Stay;
    }
    let is_template = next == '$' && is_next(chars, '{');
    if is_template {
        out.extend(chars.next());
        return Step::Enter;
    }
    let is_quote = next == '"';
    if !is_quote {
        return Step::Stay;
    }
    if !is_raw {
        return Step::Leave;
    }
    // A run of quotes ends a raw string at its last three
    let is_run_over = !is_next(chars, '"');
    let run = out.chars().rev().take_while(|found| *found == '"').count();
    let is_closing = is_run_over && run >= RAW_QUOTES;
    if is_closing {
        return Step::Leave;
    }
    Step::Stay
}

enum Step {
    Stay,
    Enter,
    Leave,
}

/// What a `/` begins in code.
fn skip_comment(chars: &mut Source<'_>, gap: &mut Gap) -> bool {
    if is_next(chars, '/') {
        for skipped in chars.by_ref() {
            let is_end = skipped == '\n';
            if is_end {
                break;
            }
        }
        gap.add(true);
        return true;
    }
    if is_next(chars, '*') {
        chars.next();
        let has_newline = skip_block(chars);
        gap.add(has_newline);
        return true;
    }
    false
}

/// Takes one character of code; `modes` changes when it opens a string or ends a template.
fn code_step(
    next: char,
    chars: &mut Source<'_>,
    (out, gap): (&mut String, &mut Gap),
    modes: &mut Vec<Mode>,
) {
    if next.is_whitespace() {
        gap.add(next == '\n');
        return;
    }
    let is_comment = next == '/' && skip_comment(chars, gap);
    if is_comment {
        return;
    }
    gap.flush(out);
    match next {
        '{' => {
            if let Some(Mode::Code { braces }) = modes.last_mut() {
                *braces += 1;
            }
        }
        '}' => {
            let is_template_end = matches!(modes.last(), Some(Mode::Code { braces: 0 }));
            let is_nested = modes.len() > 1;
            let is_ended = is_template_end && is_nested;
            if is_ended {
                modes.pop();
            } else if let Some(Mode::Code { braces }) = modes.last_mut() {
                *braces = braces.saturating_sub(1);
            }
        }
        _ => {}
    }
    match next {
        '"' => {
            if let Some(is_raw) = open_string(chars, out) {
                modes.push(Mode::String { is_raw });
            }
        }
        '\'' => copy_char_literal(chars, out),
        '`' => {
            out.push('`');
            copy_until(chars, '`', out);
        }
        other => out.push(other),
    }
}

/// The Kotlin source with comments dropped and each run of whitespace made one space, or one
/// newline when it held one. Strings, raw strings, character literals and backticked names are kept
/// as written.
pub(crate) fn normalise(source: &str) -> String {
    let mut out = String::with_capacity(source.len());
    let mut chars = source.chars().peekable();
    let mut gap = Gap::default();
    let mut modes = vec![Mode::Code { braces: 0 }];
    while let Some(next) = chars.next() {
        let Some(Mode::String { is_raw }) = modes.last() else {
            code_step(next, &mut chars, (&mut out, &mut gap), &mut modes);
            continue;
        };
        match string_step(next, *is_raw, &mut chars, &mut out) {
            Step::Stay => {}
            Step::Enter => modes.push(Mode::Code { braces: 0 }),
            Step::Leave => {
                modes.pop();
            }
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use crate::watch::kotlin::normalise;

    fn same(left: &str, right: &str) {
        assert_eq!(normalise(left), normalise(right), "{left:?} vs {right:?}");
    }

    fn differs(left: &str, right: &str) {
        assert_ne!(normalise(left), normalise(right), "{left:?} vs {right:?}");
    }

    #[test]
    fn line_and_block_comments_and_kdoc_are_no_edit() {
        same("val a = 1", "val a = 1 // why");
        same("val a = 1", "/** The a. */\nval a = 1");
        same(
            "fun f() {\n  g()\n}",
            "fun f() {\n  // note\n  g() /* x */\n}",
        );
    }

    #[test]
    fn block_comments_nest() {
        same("val a = 1", "/* a /* b */ still comment */ val a = 1");
        differs("val a = 1", "/* a /* b */ val a = 1");
    }

    #[test]
    fn layout_is_no_edit_but_a_newline_stays_one() {
        same("val a  =   1", "val a = 1");
        same("val a = 1\n\n\n  val b = 2", "val a = 1\nval b = 2");
        differs("val a = 1\nval b = 2", "val a = 1 val b = 2");
    }

    #[test]
    fn slashes_inside_strings_are_text() {
        differs("val a = \"http://x\"", "val a = \"http:\"");
        differs("val a = \"/* x */\"", "val a = \"\"");
        same("val a = \"http://x\" // url", "val a = \"http://x\"");
    }

    #[test]
    fn escaped_quotes_do_not_end_a_string() {
        differs("val a = \"\\\" // x\"", "val a = \"\\\"\"");
        differs("val a = '\"' + \"// k\"", "val a = '\"' + \"\"");
        differs(
            "val a = '\\''; val b = \"//k\"",
            "val a = '\\''; val b = \"\"",
        );
    }

    #[test]
    fn raw_strings_keep_everything() {
        differs(
            "val a = \"\"\"// not a comment\"\"\"",
            "val a = \"\"\"\"\"\"",
        );
        differs(
            "val a = \"\"\"a \" b /* c */\"\"\"",
            "val a = \"\"\"a \" b\"\"\"",
        );
        same("val a = \"\"\"x\"\"\" // c", "val a = \"\"\"x\"\"\"");
        differs("val a = \"\"\"  x\"\"\"", "val a = \"\"\" x\"\"\"");
    }

    #[test]
    fn templates_hold_code_with_its_own_strings_and_comments() {
        differs("val a = \"${b(\"//x\")}\"", "val a = \"${b(\"\")}\"");
        same("val a = \"${b /* c */}\"", "val a = \"${b }\"");
        differs(
            "val a = \"${if (x) { 1 } else { 2 }} //t\"",
            "val a = \"${if (x) { 1 } else { 2 }} \"",
        );
    }

    #[test]
    fn code_edits_and_backticked_names_count() {
        differs("val a = 1", "val a = 2");
        differs("fun `a//b`() {}", "fun `a`() {}");
        differs("val a = 1 // x", "val a = 1; val b = 2 // x");
    }

    #[test]
    fn the_empty_string_is_not_a_raw_one() {
        differs(
            "val a = \"\" // c\nval b = \"x\"",
            "val a = \"\" // c\nval b = \"y\"",
        );
        same("val a = \"\" // c", "val a = \"\"");
    }
}
