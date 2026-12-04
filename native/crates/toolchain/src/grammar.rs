//! A language's grammar, written in TypeScript, compiled into the tables the host lexes and parses
//! with: a DFA over code points for the tokens, and the rules with token and rule names resolved,
//! checked for what would loop or never end, and annotated with where a parse can recover.

mod analysis;
mod dfa;
mod features;
mod input;
mod lower;
mod nfa;
mod pattern;
mod tables;

#[cfg(test)]
mod tests;

pub use input::{Format, Grammar, Level, NamedRule, Pattern, Rule, RuleExpr, Token, TokenColor};
pub use tables::{
    CompiledFormat, CompiledLevel, CompiledRule, Expr, Lexer, Tables, TokenInfo, TokenKind,
};

use serde::Deserialize;

use crate::error::{from_json, to_json, Error, Result};

/// The input of [`compile_json`].
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
struct CompileInput {
    /// The config key the grammar is under, named in every refusal.
    key: String,
    grammar: Grammar,
    /// The language's `bracePairs`; those that are literals of the grammar are matched.
    #[serde(default)]
    brace_pairs: Vec<[String; 2]>,
}

/// Compiles a grammar into its tables; refusals name `key` and what to change.
pub fn compile(grammar: &Grammar, brace_pairs: &[[String; 2]], key: &str) -> Result<Tables> {
    lower::lower(grammar, brace_pairs).map_err(|problem| Error::Build(format!("{key}: {problem}")))
}

/// `{ key, grammar, bracePairs }` to the tables.
pub fn compile_json(input: &str) -> Result<String> {
    let CompileInput {
        key,
        grammar,
        brace_pairs,
    } = from_json(input)?;
    to_json(&compile(&grammar, &brace_pairs, &key)?)
}
