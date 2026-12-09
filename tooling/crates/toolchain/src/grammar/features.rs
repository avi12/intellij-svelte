//! What the editor does with a grammar beyond parsing it: checked against its rules and tokens, so a
//! name that would silently do nothing is refused at build time.

use crate::grammar::input::{Format, Grammar, NamedRule, Template};
use crate::grammar::tables::{CompiledFormat, CompiledTemplate};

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

fn check_nodes(grammar: &Grammar, names: &[String], key: &str) -> Result<(), String> {
    names
        .iter()
        .try_for_each(|name| check_node(grammar, name, key))
}

/// A declaration or use is a node whose name is a token the parser sees.
fn check_named(grammar: &Grammar, entries: &[NamedRule], key: &str) -> Result<(), String> {
    for NamedRule { rule, name } in entries {
        check_node(grammar, rule, key)?;
        let mut tokens = grammar.tokens.iter();
        if !tokens.any(|token| &token.name == name && !token.is_skipped) {
            return Err(format!(
                "{key}.{rule}: \"{name}\" is not a token the rules see; name one of `tokens`"
            ));
        }
    }
    Ok(())
}

fn check_structure(grammar: &Grammar) -> Result<(), String> {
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

fn check_naming(grammar: &Grammar) -> Result<(), String> {
    check_named(grammar, &grammar.declarations, "declarations")?;
    check_named(grammar, &grammar.references, "references")?;
    check_nodes(grammar, &grammar.scopes, "scopes")?;
    let declares = |rule: &String| grammar.declarations.iter().any(|entry| &entry.rule == rule);
    if let Some(rule) = grammar
        .references
        .iter()
        .map(|entry| &entry.rule)
        .find(|rule| declares(rule))
    {
        return Err(format!(
            "references.{rule}: the rule is in `declarations` too; a node declares or uses a name"
        ));
    }
    if let Some(rule) = grammar.exports.iter().find(|rule| !declares(rule)) {
        return Err(format!(
            "exports: \"{rule}\" declares nothing; add it to `declarations`"
        ));
    }
    Ok(())
}

pub(super) fn check(grammar: &Grammar) -> Result<(), String> {
    check_nodes(grammar, &grammar.folds, "folds")?;
    check_structure(grammar)?;
    check_naming(grammar)?;
    let Some(format) = &grammar.format else {
        return Ok(());
    };
    check_nodes(grammar, &format.indent, "format.indent")?;
    check_nodes(grammar, &format.align, "format.align")?;
    format
        .wrap
        .keys()
        .try_for_each(|name| check_node(grammar, name, "format.wrap"))
}

/// Resolves the token of a template language's other language.
pub(super) fn compile_template(
    template: &Template,
    grammar: &Grammar,
    index: impl Fn(&str) -> Option<usize>,
) -> Result<CompiledTemplate, String> {
    let content = &template.content;
    let is_seen = grammar
        .tokens
        .iter()
        .any(|token| &token.name == content && !token.is_skipped);
    let found = index(content).filter(|_| is_seen).ok_or_else(|| {
        format!(
            "template.content: \"{content}\" is not a token the rules see; name one of `tokens`"
        )
    })?;
    Ok(CompiledTemplate {
        content: found,
        language: template.language.clone(),
    })
}

/// Resolves the spaced tokens by `index`, which knows the literals and the named tokens.
pub(super) fn compile_format(
    format: &Format,
    index: impl Fn(&str) -> Option<usize>,
) -> Result<CompiledFormat, String> {
    let tokens = |key: &str, names: &[String], around: &[String]| {
        let found = names.iter().chain(around).map(|name| {
            index(name).ok_or_else(|| {
                format!("format.{key}: \"{name}\" is not a literal or a token of the grammar")
            })
        });
        found.collect::<Result<Vec<usize>, String>>()
    };
    let around = &format.space_around;
    Ok(CompiledFormat {
        indent: format.indent.clone(),
        space_before: tokens("spaceBefore", &format.space_before, around)?,
        space_after: tokens("spaceAfter", &format.space_after, around)?,
        no_space_before: tokens("noSpaceBefore", &format.no_space_before, &[])?,
        no_space_after: tokens("noSpaceAfter", &format.no_space_after, &[])?,
        wrap: format.wrap.clone(),
        align: format.align.clone(),
    })
}
