//! The grammar as `defineGrammar` of `intellij-svelte/grammar` writes it.

use std::collections::BTreeMap;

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
    pub structure: Vec<NamedRule>,
    /// Rules whose nodes declare a name.
    #[serde(default)]
    pub declarations: Vec<NamedRule>,
    /// Rules whose nodes use a declared name.
    #[serde(default)]
    pub references: Vec<NamedRule>,
    /// Rules whose names are seen only inside their node.
    #[serde(default)]
    pub scopes: Vec<String>,
    /// Declaring rules whose top-level names other files see.
    #[serde(default)]
    pub exports: Vec<String>,
    /// How the formatter lays the language out.
    #[serde(default)]
    pub format: Option<Format>,
    /// Characters typed in pairs.
    #[serde(default)]
    pub quotes: Vec<char>,
    /// The text of the color settings page.
    #[serde(default)]
    pub sample: Option<String>,
    /// For a template language, the token that is another language's text.
    #[serde(default)]
    pub template: Option<Template>,
}

/// The other language of a template language.
#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Template {
    /// The token whose text is that language.
    pub content: String,
    /// The IDE's id of the language.
    pub language: String,
}

/// When the items of a node go on lines of their own.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum WrapStyle {
    /// Those past the right margin.
    IfLong,
    /// All of them once the node does not fit.
    ChopDown,
    /// All of them.
    Always,
}

/// What the formatter does: the rules it indents and the tokens, literals or named, it spaces.
#[derive(Debug, Default, Deserialize)]
#[serde(default, deny_unknown_fields, rename_all = "camelCase")]
pub struct Format {
    /// Rules whose contents are indented.
    pub indent: Vec<String>,
    /// Tokens with one space on both sides.
    pub space_around: Vec<String>,
    /// Tokens with one space before.
    pub space_before: Vec<String>,
    /// Tokens with one space after.
    pub space_after: Vec<String>,
    /// Tokens with nothing before.
    pub no_space_before: Vec<String>,
    /// Tokens with nothing after.
    pub no_space_after: Vec<String>,
    /// Rules whose items wrap.
    pub wrap: BTreeMap<String, WrapStyle>,
    /// Rules whose items line up.
    pub align: Vec<String>,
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

/// A rule and the child of its node that names it: a structure view entry, a declaration or a use.
#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct NamedRule {
    /// The rule.
    pub rule: String,
    /// The token or rule whose text is the name.
    pub name: String,
}
