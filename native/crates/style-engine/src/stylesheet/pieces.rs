//! What a block is made of, in the order it is written: runs of declarations, index-rules without a
//! block, and blocks with what is before them.

use crate::javascript::number::js_trim;
use crate::syntax::{closing, marks_from};

const CUSTOM_PREFIX: &str = "--";

/// One piece of a block.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Piece<'a> {
    /// Declarations with nothing between them.
    Declarations(&'a str),
    /// `@layer a, b`.
    Statement(&'a str),
    /// `.a > .b { ... }` or `@media (...) { ... }`.
    Block { prelude: &'a str, body: &'a str },
}

// Where what starts at `start` ends, and whether a block opens there.
fn stop_of(text: &str, start: usize) -> (usize, bool) {
    let written = text.get(start..).unwrap_or_default();
    // The value of a custom property may hold a block of its own.
    let is_custom = js_trim(written).starts_with(CUSTOM_PREFIX);
    marks_from(text, start)
        .find(|mark| {
            let is_opening = mark.byte == b'{' && !is_custom;
            mark.depth == 0 && (mark.byte == b';' || is_opening)
        })
        .map_or((text.len(), false), |mark| (mark.index, mark.byte == b'{'))
}

/// The pieces of a block's text, in order.
pub(crate) fn pieces(text: &str) -> Vec<Piece<'_>> {
    let mut found = Vec::new();
    // Where the run of declarations being read starts.
    let mut run: Option<usize> = None;
    let mut start = 0;
    let is_inside = |index: usize| index < text.len();
    while is_inside(start) {
        let (stop, is_block) = stop_of(text, start);
        let own = js_trim(text.get(start..stop).unwrap_or_default());
        let is_statement = own.starts_with('@');
        let is_declaration = !is_block && !is_statement;
        if is_declaration {
            let is_written = !own.is_empty();
            if is_written {
                run.get_or_insert(start);
            }

            start = stop + 1;
            continue;
        }

        if let Some(from) = run.take() {
            found.push(Piece::Declarations(run_text(text, from, start)));
        }

        if !is_block {
            found.push(Piece::Statement(own));
            start = stop + 1;
            continue;
        }

        let close = closing(text, stop).unwrap_or(text.len());
        found.push(Piece::Block {
            prelude: own,
            body: text.get(stop + 1..close).unwrap_or_default(),
        });
        start = close + 1;
    }

    if let Some(from) = run {
        found.push(Piece::Declarations(run_text(text, from, text.len())));
    }

    found
}

fn run_text(text: &str, from: usize, to: usize) -> &str {
    let run = js_trim(text.get(from..to).unwrap_or_default());
    js_trim(run.trim_end_matches(';'))
}

#[cfg(test)]
mod tests {
    use crate::stylesheet::pieces::{pieces, Piece};

    #[test]
    fn keeps_declarations_and_blocks_in_order() {
        let text = "color: red; gap: 1px; & .a { b: c { d } } margin: 0; @layer x; --y: { z; }; w: url(a;b) ";
        assert_eq!(
            pieces(text),
            [
                Piece::Declarations("color: red; gap: 1px"),
                Piece::Block {
                    prelude: "& .a",
                    body: " b: c { d } "
                },
                Piece::Declarations("margin: 0"),
                Piece::Statement("@layer x"),
                Piece::Declarations("--y: { z; }; w: url(a;b)"),
            ]
        );
        assert_eq!(pieces(" ; ;"), []);
        assert_eq!(
            pieces("a { b: c"),
            [Piece::Block {
                prelude: "a",
                body: " b: c"
            }]
        );
    }
}
