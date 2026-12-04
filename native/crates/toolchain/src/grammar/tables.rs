//! The compiled grammar, as the host's `GrammarTables.kt` reads it.

use serde::Serialize;

use crate::grammar::input::TokenColor;

/// The format of the tables, which the host checks.
pub(super) const TABLES_VERSION: u32 = 1;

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
    pub structure: Vec<Structure>,
    /// Opening and closing tokens the editor matches.
    pub braces: Vec<[usize; 2]>,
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

/// A node type of the structure view.
#[derive(Debug, Serialize)]
pub struct Structure {
    /// The node type listed.
    pub rule: String,
    /// The child type that names it.
    pub name: String,
}
