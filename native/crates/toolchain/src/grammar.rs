//! A language's grammar, written in TypeScript, compiled into the tables the host lexes and parses
//! with: a DFA over code points for the tokens, and the rules with token and rule names resolved,
//! checked for what would loop or never end, and annotated with where a parse can recover.

mod analysis;
mod dfa;
mod input;
mod lower;
mod nfa;
mod pattern;
mod tables;

#[cfg(test)]
mod tests;

pub use input::{Grammar, Level, Pattern, Rule, RuleExpr, StructureEntry, Token};
pub use tables::{
    CompiledLevel, CompiledRule, Expr, Lexer, Structure, Tables, TokenInfo, TokenKind,
};

use serde::Deserialize;

use crate::error::{from_json, to_json, Error, Result};

/// The input of [`compile_json`].
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct CompileInput {
    /// The config key the grammar is under, named in every refusal.
    key: String,
    grammar: Grammar,
}

/// Compiles a grammar into its tables; refusals name `key` and what to change.
pub fn compile(grammar: &Grammar, key: &str) -> Result<Tables> {
    lower::lower(grammar).map_err(|problem| Error::Build(format!("{key}: {problem}")))
}

/// `{ key, grammar }` to the tables.
pub fn compile_json(input: &str) -> Result<String> {
    let CompileInput { key, grammar } = from_json(input)?;
    to_json(&compile(&grammar, &key)?)
}
