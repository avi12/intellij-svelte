//! The compiled grammar, as the host's `GrammarTables.kt` reads it.

use std::collections::BTreeMap;

use serde::Serialize;

use crate::grammar::input::{NamedRule, TokenColor, WrapStyle};

/// The format of the tables, which the host checks.
pub(super) const TABLES_VERSION: u32 = 2;

/// Everything the host needs to lex, parse and present a language.
#[derive(Debug, Serialize)]
pub struct Tables {
    pub(super) version: u32,
    /// Literals first, so they win a tie of length over a named token.
    pub tokens: Vec<TokenInfo>,
    /// The tokens' automaton.
    pub lexer: Lexer,
    /// The start rule first.
    pub rules: Vec<CompiledRule>,
    /// Names of the node types that fold.
    pub folds: Vec<String>,
    /// Node types of the structure view.
    pub structure: Vec<NamedRule>,
    /// Opening and closing tokens the editor matches.
    pub braces: Vec<[usize; 2]>,
    /// Node types that declare a name.
    pub declarations: Vec<NamedRule>,
    /// Node types that use a name.
    pub references: Vec<NamedRule>,
    /// Node types that scope names.
    pub scopes: Vec<String>,
    /// Declaring node types seen from other files.
    pub exports: Vec<String>,
    /// The formatter's rules.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub format: Option<CompiledFormat>,
    /// Characters typed in pairs.
    pub quotes: Vec<char>,
    /// The text of the color settings page.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sample: Option<String>,
    /// The other language of a template language.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub template: Option<CompiledTemplate>,
}

/// The other language of a template language, with the token resolved.
#[derive(Debug, Serialize)]
pub struct CompiledTemplate {
    /// The index of the token whose text is that language.
    pub content: usize,
    /// The IDE's id of the language.
    pub language: String,
}

/// The formatter's rules, with the tokens resolved to indexes.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CompiledFormat {
    /// Node types whose contents are indented.
    pub indent: Vec<String>,
    /// Tokens with one space before.
    pub space_before: Vec<usize>,
    /// Tokens with one space after.
    pub space_after: Vec<usize>,
    /// Tokens with nothing before.
    pub no_space_before: Vec<usize>,
    /// Tokens with nothing after.
    pub no_space_after: Vec<usize>,
    /// Node types whose items wrap.
    #[serde(skip_serializing_if = "BTreeMap::is_empty")]
    pub wrap: BTreeMap<String, WrapStyle>,
    /// Node types whose items line up.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub align: Vec<String>,
}

/// What the parser does with a token.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum TokenKind {
    /// A token rules match.
    Token,
    /// Skipped, as spacing.
    Whitespace,
    /// Skipped, as a comment.
    Comment,
}

/// One token type.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TokenInfo {
    /// Its name; a literal's is its text.
    pub name: String,
    /// What the parser does with it.
    pub kind: TokenKind,
    /// Whether it is a literal of the rules.
    pub is_literal: bool,
    /// The editor's color.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub color: Option<TokenColor>,
}

/// A deterministic automaton over code points; state 0 starts every token.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Lexer {
    /// Ascending first code points of the intervals, the first 0.
    pub interval_starts: Vec<u32>,
    /// The equivalence class of each interval.
    pub interval_classes: Vec<usize>,
    /// How many classes there are.
    pub class_count: usize,
    /// `state * class_count + class` to the next state, or -1.
    pub transitions: Vec<i64>,
    /// The token each state ends, or -1.
    pub accepts: Vec<i64>,
}

/// One rule.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CompiledRule {
    /// Its name.
    pub name: String,
    /// Whether a match makes a node of the tree.
    pub is_node: bool,
    /// What it matches.
    pub body: Expr,
}

/// What a rule matches, with names resolved.
#[derive(Debug, Serialize)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum Expr {
    /// A token.
    Token {
        /// Its index.
        token: usize,
    },
    /// Another rule.
    Rule {
        /// Its index.
        rule: usize,
    },
    /// A sequence.
    Seq {
        /// The members, cuts removed.
        members: Vec<Expr>,
        /// How many members match before the sequence is committed.
        #[serde(skip_serializing_if = "Option::is_none")]
        commit: Option<usize>,
    },
    /// An ordered choice.
    Choice {
        /// The members.
        members: Vec<Expr>,
    },
    /// A repetition.
    Repeat {
        /// What repeats.
        content: Box<Expr>,
        /// The fewest matches.
        min: u8,
        /// For a list of rules: the tokens that may follow it, which recovery never skips.
        #[serde(skip_serializing_if = "Option::is_none")]
        follow: Option<Vec<usize>>,
    },
    /// An optional part.
    Optional {
        /// What may be there.
        content: Box<Expr>,
    },
    /// Binary operators.
    Operators {
        /// What the operators join.
        operand: Box<Expr>,
        /// The levels, loosest first.
        levels: Vec<CompiledLevel>,
    },
}

/// One precedence level.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CompiledLevel {
    /// The operators' token indexes.
    pub tokens: Vec<usize>,
    /// Whether it groups to the right.
    pub is_right_associative: bool,
}
