//! The grammar as `defineGrammar` of `intellij-svelte/grammar` writes it.

use serde::{Deserialize, Serialize};

/// A whole grammar: tokens, rules (the first is the whole file) and what the editor does with them.
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Grammar {
    /// The named tokens, in the order that breaks a tie of length.
    pub tokens: Vec<Token>,
    /// The rules, the start rule first.
    pub rules: Vec<Rule>,
    /// Rules whose nodes fold.
    #[serde(default)]
    pub folds: Vec<String>,
    /// Rules listed in the structure view.
    #[serde(default)]
    pub structure: Vec<StructureEntry>,
}

/// A token matched by a regular expression.
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Token {
    /// What rules call it.
    pub name: String,
    /// The JavaScript regular expression.
    pub pattern: Pattern,
    /// Whether the parser never sees it, as whitespace and comments.
    pub is_skipped: bool,
    /// The editor's color for it.
    pub color: Option<TokenColor>,
}

/// The colors of `TokenColor` of `intellij-svelte/grammar`, named as the platform names them.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
#[expect(missing_docs, reason = "each is the platform's color of the same name")]
pub enum TokenColor {
    BlockComment,
    Braces,
    Brackets,
    ClassName,
    Comma,
    Constant,
    DocComment,
    Dot,
    FunctionCall,
    FunctionDeclaration,
    Identifier,
    Keyword,
    Label,
    LineComment,
    LocalVariable,
    MarkupAttribute,
    MarkupTag,
    Metadata,
    Number,
    OperationSign,
    Parameter,
    Parentheses,
    PredefinedSymbol,
    Semicolon,
    String,
    ValidStringEscape,
}

/// A JavaScript regular expression: `source` and `flags`.
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Pattern {
    /// The text between the slashes.
    pub source: String,
    /// The letters after the closing slash.
    pub flags: String,
}

/// One named rule.
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Rule {
    /// Its name, the type of the nodes it makes.
    pub name: String,
    /// Whether it makes no node of its own.
    #[serde(default)]
    pub is_hidden: bool,
    /// What it matches.
    pub body: RuleExpr,
}

/// What a rule matches.
#[derive(Debug, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase", deny_unknown_fields)]
pub enum RuleExpr {
    /// Exactly this text, as one token.
    Literal {
        /// The text.
        value: String,
    },
    /// A token or rule by name.
    Ref {
        /// The name.
        name: String,
    },
    /// Each member, in order.
    Seq {
        /// The members.
        members: Vec<RuleExpr>,
    },
    /// The first member that matches.
    Choice {
        /// The members.
        members: Vec<RuleExpr>,
    },
    /// The content, `min` times or more.
    Repeat {
        /// What repeats.
        content: Box<RuleExpr>,
        /// 0 or 1.
        min: u8,
    },
    /// The content or nothing.
    Optional {
        /// What may be there.
        content: Box<RuleExpr>,
    },
    /// From here on the enclosing sequence no longer backtracks.
    Cut {},
    /// Binary operators over an operand.
    Operators {
        /// What the operators join.
        operand: Box<RuleExpr>,
        /// The precedence levels, loosest first.
        levels: Vec<Level>,
    },
}

/// One precedence level of [`RuleExpr::Operators`].
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Level {
    /// The operators' texts.
    pub operators: Vec<String>,
    /// Whether `a op b op c` groups to the right.
    pub is_right_associative: bool,
}

/// A rule listed in the structure view, and the child that names its entry.
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct StructureEntry {
    /// The rule.
    pub rule: String,
    /// The token or rule whose text names the entry.
    pub name: String,
}
