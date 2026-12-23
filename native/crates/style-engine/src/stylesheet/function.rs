//! `@function --name(--a <type>: default) returns <type> { ... }`: a function a stylesheet defines.

use crate::javascript::number::js_trim;
use crate::media::{parse_media_query_with, CustomMedia, MediaQuery};
use crate::stylesheet::declarations::parse_declarations;
use crate::stylesheet::pieces::{pieces, Piece};
use crate::stylesheet::supports::supports;
use crate::syntax::{after_word, call_argument, closing, identifier, marks, split_top};

const CUSTOM_PREFIX: &str = "--";
const RESULT: &str = "result";
const ANY_SYNTAX: &str = "*";

/// One parameter of a custom function.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Parameter {
    /// `--name`.
    pub name: String,
    /// Its type; `None` for any value.
    pub syntax: Option<String>,
    /// What it is when no argument is given.
    pub default: Option<String>,
}

/// One declaration of a function's body: a local custom property, or `result`.
#[derive(Debug, Clone)]
pub struct FunctionStep {
    /// Every `@media` around it.
    pub media: Vec<MediaQuery>,
    /// `--local` or `result`.
    pub name: String,
    /// What it says.
    pub value: String,
}

/// A function a stylesheet defines.
#[derive(Debug, Clone)]
pub struct CustomFunction {
    /// Its parameters, in order.
    pub parameters: Vec<Parameter>,
    /// The type of its result; `None` for any value.
    pub returns: Option<String>,
    /// Its body: a later step replaces an earlier one of the same name.
    pub steps: Vec<FunctionStep>,
}

// `<length>`, `type(<length> | auto)` or `*`: the syntax, `None` for any value.
fn syntax_of(written: &str) -> Option<String> {
    let syntax = call_argument(written, "type").map_or(written, js_trim);
    let is_limiting = !syntax.is_empty() && syntax != ANY_SYNTAX;
    is_limiting.then(|| syntax.to_owned())
}

fn parameter_of(written: &str) -> Result<Parameter, String> {
    let named = identifier(written).filter(|(name, _)| name.starts_with(CUSTOM_PREFIX));
    let (name, length) = named
        .ok_or_else(|| format!("\"{written}\" is not a parameter: write --name <type>: default"))?;
    let rest = written.get(length..).unwrap_or_default();
    let colon = marks(rest).find(|mark| mark.depth == 0 && mark.byte == b':');
    let (kind, default) = colon.map_or((rest, None), |mark| {
        (
            rest.get(..mark.index).unwrap_or_default(),
            rest.get(mark.index + 1..).map(js_trim),
        )
    });
    Ok(Parameter {
        name: name.into_owned(),
        syntax: syntax_of(js_trim(kind)),
        default: default.map(str::to_owned),
    })
}

fn add_steps(
    body: &str,
    media: &[MediaQuery],
    custom: &CustomMedia,
    steps: &mut Vec<FunctionStep>,
) -> Result<(), String> {
    for piece in pieces(body) {
        match piece {
            Piece::Declarations(text) => {
                for declaration in parse_declarations(text) {
                    let is_read = declaration.property == RESULT
                        || declaration.property.starts_with(CUSTOM_PREFIX);
                    if !is_read {
                        return Err(format!(
                            "\"{}\" is neither result nor a custom property",
                            declaration.property
                        ));
                    }

                    steps.push(FunctionStep {
                        media: media.to_vec(),
                        name: declaration.property,
                        value: declaration.value,
                    });
                }
            }
            Piece::Block { prelude, body } => {
                if let Some(query) = after_word(prelude, "@media") {
                    let mut inside = media.to_vec();
                    inside.push(parse_media_query_with(query, custom)?);
                    add_steps(body, &inside, custom, steps)?;
                } else if let Some(condition) = after_word(prelude, "@supports") {
                    if supports(condition) {
                        add_steps(body, media, custom, steps)?;
                    }
                } else {
                    return Err(format!(
                        "\"{prelude}\" cannot be in a function: only @media and @supports can"
                    ));
                }
            }
            Piece::Statement(statement) => {
                return Err(format!("\"{statement}\" cannot be in a function"));
            }
        }
    }

    Ok(())
}

/// Reads an `@function`: its name and what it does, or why it is skipped.
pub(crate) fn read_function(
    written: &str,
    body: &str,
    custom: &CustomMedia,
) -> Result<(String, CustomFunction), String> {
    let shape = || "write @function --name(--parameter <type>: default) returns <type>".to_owned();
    let named = identifier(written).filter(|(name, _)| name.starts_with(CUSTOM_PREFIX));
    let (name, length) = named.ok_or_else(shape)?;
    let after = written.get(length..).unwrap_or_default();
    let is_open = after.starts_with('(');
    let close = is_open
        .then(|| closing(after, 0))
        .flatten()
        .ok_or_else(shape)?;
    let parameters = split_top(after.get(1..close).unwrap_or_default(), b',')
        .into_iter()
        .filter(|part| !part.is_empty())
        .map(parameter_of)
        .collect::<Result<Vec<_>, _>>()?;
    let rest = js_trim(after.get(close + 1..).unwrap_or_default());
    let returns = if rest.is_empty() {
        None
    } else {
        syntax_of(after_word(rest, "returns").ok_or_else(shape)?)
    };
    let mut steps = Vec::new();
    add_steps(body, &[], custom, &mut steps)?;
    let has_result = steps.iter().any(|step| step.name == RESULT);
    if !has_result {
        return Err("it has no result".to_owned());
    }

    Ok((
        name.into_owned(),
        CustomFunction {
            parameters,
            returns,
            steps,
        },
    ))
}
