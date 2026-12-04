//! Resolves the names and literals of a grammar into token and rule indexes, and builds the tables.

use std::collections::{BTreeSet, HashMap};

use regex_syntax::hir::Hir;

use crate::grammar::input::{Grammar, Level, RuleExpr, Token, TokenColor};
use crate::grammar::nfa::Nfa;
use crate::grammar::tables::{
    CompiledLevel, CompiledRule, Expr, Structure, Tables, TokenInfo, TokenKind, TABLES_VERSION,
};
use crate::grammar::{analysis, dfa, pattern};

const COMMENT_COLORS: [TokenColor; 3] = [
    TokenColor::LineComment,
    TokenColor::BlockComment,
    TokenColor::DocComment,
];

/// The color of a literal of the rules, which has no declaration to give one.
fn literal_color(text: &str) -> TokenColor {
    match text {
        "(" | ")" => TokenColor::Parentheses,
        "{" | "}" => TokenColor::Braces,
        "[" | "]" => TokenColor::Brackets,
        "," => TokenColor::Comma,
        ";" => TokenColor::Semicolon,
        "." => TokenColor::Dot,
        word if word.starts_with(|first: char| first.is_alphabetic() || first == '_') => {
            TokenColor::Keyword
        }
        _ => TokenColor::OperationSign,
    }
}

/// The literals of an expression, in the order they appear.
fn literals<'grammar>(expr: &'grammar RuleExpr, out: &mut Vec<&'grammar str>) {
    match expr {
        RuleExpr::Literal { value } => out.push(value),
        RuleExpr::Ref { .. } | RuleExpr::Cut {} => {}
        RuleExpr::Seq { members } | RuleExpr::Choice { members } => {
            for member in members {
                literals(member, out);
            }
        }
        RuleExpr::Repeat { content, .. } | RuleExpr::Optional { content } => literals(content, out),
        RuleExpr::Operators { operand, levels } => {
            literals(operand, out);
            let operators = levels.iter().flat_map(|level| &level.operators);
            out.extend(operators.map(String::as_str));
        }
    }
}

struct Names<'grammar> {
    literals: HashMap<&'grammar str, usize>,
    /// Each named token's index, and whether it is skipped.
    tokens: HashMap<&'grammar str, (usize, bool)>,
    rules: HashMap<&'grammar str, usize>,
}

impl Names<'_> {
    fn literal(&self, value: &str) -> usize {
        self.literals.get(value).copied().unwrap_or_default()
    }

    fn reference(&self, name: &str) -> Result<Expr, String> {
        if let Some(rule) = self.rules.get(name) {
            return Ok(Expr::Rule { rule: *rule });
        }
        match self.tokens.get(name) {
            Some((token, false)) => Ok(Expr::Token { token: *token }),
            Some((_, true)) => Err(format!(
                "\"{name}\" is skipped, so no rule ever sees it; declare it with token() instead of skip()"
            )),
            None => Err(format!("\"{name}\" is not a token or a rule of the grammar")),
        }
    }

    fn all(&self, members: &[RuleExpr]) -> Result<Vec<Expr>, String> {
        members.iter().map(|member| self.expr(member)).collect()
    }

    fn expr(&self, expr: &RuleExpr) -> Result<Expr, String> {
        Ok(match expr {
            RuleExpr::Literal { value } => Expr::Token {
                token: self.literal(value),
            },
            RuleExpr::Ref { name } => self.reference(name)?,
            RuleExpr::Seq { members } => self.sequence(members)?,
            RuleExpr::Choice { members } => Expr::Choice {
                members: self.all(members)?,
            },
            RuleExpr::Repeat { content, min } => Expr::Repeat {
                content: Box::new(self.expr(content)?),
                min: *min,
                follow: None,
            },
            RuleExpr::Optional { content } => Expr::Optional {
                content: Box::new(self.expr(content)?),
            },
            RuleExpr::Cut {} => return Err("cut goes directly inside seq()".to_owned()),
            RuleExpr::Operators { .. } => {
                return Err("operators() is a whole rule; give it a rule of its own".to_owned())
            }
        })
    }

    fn sequence(&self, members: &[RuleExpr]) -> Result<Expr, String> {
        if matches!(members.first(), Some(RuleExpr::Cut {})) {
            return Err("cut comes after what identifies the construct, not first".to_owned());
        }
        let mut compiled = Vec::with_capacity(members.len());
        let mut commit = None;
        for member in members {
            if matches!(member, RuleExpr::Cut {}) {
                commit.get_or_insert(compiled.len());
            } else {
                compiled.push(self.expr(member)?);
            }
        }
        Ok(Expr::Seq {
            members: compiled,
            commit,
        })
    }

    fn operators(&self, operand: &RuleExpr, levels: &[Level]) -> Result<Expr, String> {
        Ok(Expr::Operators {
            operand: Box::new(self.expr(operand)?),
            levels: levels
                .iter()
                .map(|level| CompiledLevel {
                    tokens: level
                        .operators
                        .iter()
                        .map(|operator| self.literal(operator))
                        .collect(),
                    is_right_associative: level.is_right_associative,
                })
                .collect(),
        })
    }

    fn rule_body(&self, body: &RuleExpr, is_hidden: bool) -> Result<Expr, String> {
        match body {
            RuleExpr::Operators { .. } if is_hidden => Err(
                "operators() makes nodes named after its rule, which cannot be hidden".to_owned(),
            ),
            RuleExpr::Operators { operand, levels } => self.operators(operand, levels),
            other => self.expr(other),
        }
    }
}

fn token_info(token: &Token) -> TokenInfo {
    let is_comment = token
        .color
        .is_some_and(|color| COMMENT_COLORS.contains(&color));
    let kind = match (token.is_skipped, is_comment) {
        (false, _) => TokenKind::Token,
        (true, true) => TokenKind::Comment,
        (true, false) => TokenKind::Whitespace,
    };
    TokenInfo {
        name: token.name.clone(),
        kind,
        is_literal: false,
        color: token.color,
    }
}

fn check_names(grammar: &Grammar) -> Result<(), String> {
    if grammar.rules.is_empty() {
        return Err(
            "a grammar needs at least one rule; the first one is the whole file".to_owned(),
        );
    }
    let mut seen = BTreeSet::new();
    let tokens = grammar.tokens.iter().map(|token| &token.name);
    for name in tokens.chain(grammar.rules.iter().map(|rule| &rule.name)) {
        if !seen.insert(name) {
            return Err(format!(
                "\"{name}\" names two things; tokens and rules share one namespace"
            ));
        }
    }
    Ok(())
}

/// A rule an editor feature lists must be one that makes nodes.
fn check_node(grammar: &Grammar, name: &str, key: &str) -> Result<(), String> {
    let mut named = grammar.rules.iter().skip(1);
    if named.any(|rule| rule.name == name && !rule.is_hidden) {
        return Ok(());
    }
    Err(format!(
        "{key}: \"{name}\" makes no node; name a rule other than the first that is not hidden"
    ))
}

fn check_features(grammar: &Grammar) -> Result<(), String> {
    for fold in &grammar.folds {
        check_node(grammar, fold, "folds")?;
    }
    for entry in &grammar.structure {
        check_node(grammar, &entry.rule, "structure")?;
        let name = &entry.name;
        let is_known = grammar.tokens.iter().any(|token| &token.name == name)
            || grammar.rules.iter().any(|rule| &rule.name == name);
        if !is_known {
            return Err(format!(
                "structure.{}: \"{name}\" is not a token or a rule",
                entry.rule
            ));
        }
    }
    Ok(())
}

/// The literal and named tokens, literals first, and their automaton.
fn lex_tables<'grammar>(
    grammar: &'grammar Grammar,
    names: &mut Names<'grammar>,
) -> Result<(Vec<TokenInfo>, Nfa), String> {
    let mut texts = Vec::new();
    for rule in &grammar.rules {
        literals(&rule.body, &mut texts);
    }
    let mut tokens = Vec::new();
    let mut nfa = Nfa::default();
    for text in texts {
        if text.is_empty() {
            return Err("a literal \"\" matches nothing; use optional() instead".to_owned());
        }
        if names.literals.contains_key(text) {
            continue;
        }
        names.literals.insert(text, tokens.len());
        tokens.push(TokenInfo {
            name: text.to_owned(),
            kind: TokenKind::Token,
            is_literal: true,
            color: Some(literal_color(text)),
        });
        nfa.add(&Hir::literal(text.as_bytes()))?;
    }
    for token in &grammar.tokens {
        let in_token = |problem| format!("tokens.{}: {problem}", token.name);
        let hir = pattern::parse(&token.pattern).map_err(in_token)?;
        let is_empty_match = hir.properties().minimum_len() == Some(0);
        if is_empty_match {
            let problem = "the pattern matches empty text; a token needs at least one character";
            return Err(in_token(problem.to_owned()));
        }
        names
            .tokens
            .insert(&token.name, (tokens.len(), token.is_skipped));
        tokens.push(token_info(token));
        nfa.add(&hir).map_err(in_token)?;
    }
    Ok((tokens, nfa))
}

fn compile_rules(grammar: &Grammar, names: &Names<'_>) -> Result<Vec<CompiledRule>, String> {
    grammar
        .rules
        .iter()
        .enumerate()
        .map(|(index, rule)| {
            let is_hidden = rule.is_hidden;
            let body = names
                .rule_body(&rule.body, is_hidden)
                .map_err(|problem| format!("rules.{}: {problem}", rule.name))?;
            // The start rule's content is the file's own; operators make a node per application
            let is_node = index > 0 && !is_hidden && !matches!(body, Expr::Operators { .. });
            Ok(CompiledRule {
                name: rule.name.clone(),
                is_node,
                body,
            })
        })
        .collect()
}

/// Compiles the grammar; a refusal says what to change, without the config key.
pub(super) fn lower(grammar: &Grammar, brace_pairs: &[[String; 2]]) -> Result<Tables, String> {
    check_names(grammar)?;
    check_features(grammar)?;
    let rule_names = grammar.rules.iter().enumerate();
    let mut names = Names {
        literals: HashMap::new(),
        tokens: HashMap::new(),
        rules: rule_names
            .map(|(index, rule)| (rule.name.as_str(), index))
            .collect(),
    };
    let (tokens, nfa) = lex_tables(grammar, &mut names)?;
    let mut rules = compile_rules(grammar, &names)?;
    analysis::analyze(&mut rules)?;
    let structure = grammar.structure.iter().map(|entry| Structure {
        rule: entry.rule.clone(),
        name: entry.name.clone(),
    });
    let braces = brace_pairs.iter().filter_map(|[open, close]| {
        let open = names.literals.get(open.as_str())?;
        Some([*open, *names.literals.get(close.as_str())?])
    });
    let braces = braces.collect();
    Ok(Tables {
        braces,
        version: TABLES_VERSION,
        tokens,
        lexer: dfa::build(&nfa)?,
        rules,
        folds: grammar.folds.clone(),
        structure: structure.collect(),
    })
}
