//! What the compiled rules imply: which can match nothing, which would recurse forever, and what
//! may follow each list, where a parse that went wrong can pick up again.

use std::collections::BTreeSet;

use crate::grammar::tables::{CompiledRule, Expr};

type Set = BTreeSet<usize>;

struct Facts {
    nullable: Vec<bool>,
    first: Vec<Set>,
    follow: Vec<Set>,
}

impl Facts {
    fn is_nullable(&self, expr: &Expr) -> bool {
        match expr {
            Expr::Token { .. } => false,
            Expr::Rule { rule } => self.nullable.get(*rule) == Some(&true),
            Expr::Seq { members, .. } => members.iter().all(|member| self.is_nullable(member)),
            Expr::Choice { members } => members.iter().any(|member| self.is_nullable(member)),
            Expr::Repeat { content, min, .. } => *min == 0 || self.is_nullable(content),
            Expr::Optional { .. } => true,
            Expr::Operators { operand, .. } => self.is_nullable(operand),
        }
    }

    fn first_of(&self, expr: &Expr) -> Set {
        match expr {
            Expr::Token { token } => Set::from([*token]),
            Expr::Rule { rule } => self.first.get(*rule).cloned().unwrap_or_default(),
            Expr::Seq { members, .. } => {
                let mut out = Set::new();
                for member in members {
                    out.extend(self.first_of(member));
                    if !self.is_nullable(member) {
                        break;
                    }
                }
                out
            }
            Expr::Choice { members } => members
                .iter()
                .flat_map(|member| self.first_of(member))
                .collect(),
            Expr::Repeat { content, .. } | Expr::Optional { content } => self.first_of(content),
            Expr::Operators { operand, .. } => self.first_of(operand),
        }
    }

    /// Walks `expr`, which `after` may follow: adds to the follow sets of the rules it names and
    /// annotates its lists of rules.
    fn follow_in(&mut self, expr: &mut Expr, after: &Set) {
        match expr {
            Expr::Token { .. } => {}
            Expr::Rule { rule } => {
                if let Some(set) = self.follow.get_mut(*rule) {
                    set.extend(after);
                }
            }
            Expr::Seq { members, .. } => {
                let mut following = after.clone();
                for member in members.iter_mut().rev() {
                    self.follow_in(member, &following);
                    let mut next = self.first_of(member);
                    if self.is_nullable(member) {
                        next.extend(&following);
                    }
                    following = next;
                }
            }
            Expr::Choice { members } => {
                for member in members {
                    self.follow_in(member, after);
                }
            }
            Expr::Repeat {
                content, follow, ..
            } => {
                if is_list_of_rules(content) {
                    *follow = Some(after.iter().copied().collect());
                }
                let mut inner = self.first_of(content);
                inner.extend(after);
                self.follow_in(content, &inner);
            }
            Expr::Optional { content } => self.follow_in(content, after),
            Expr::Operators { operand, levels } => {
                let mut inner = after.clone();
                inner.extend(levels.iter().flat_map(|level| level.tokens.iter().copied()));
                self.follow_in(operand, &inner);
            }
        }
    }

    /// The rules `expr` can enter before it has read any token.
    fn left_edge(&self, expr: &Expr, out: &mut Set) {
        match expr {
            Expr::Token { .. } => {}
            Expr::Rule { rule } => {
                out.insert(*rule);
            }
            Expr::Seq { members, .. } => {
                for member in members {
                    self.left_edge(member, out);
                    if !self.is_nullable(member) {
                        break;
                    }
                }
            }
            Expr::Choice { members } => {
                for member in members {
                    self.left_edge(member, out);
                }
            }
            Expr::Repeat { content, .. } | Expr::Optional { content } => {
                self.left_edge(content, out);
            }
            Expr::Operators { operand, .. } => self.left_edge(operand, out),
        }
    }

    fn has_empty_repeat(&self, expr: &Expr) -> bool {
        match expr {
            Expr::Token { .. } | Expr::Rule { .. } => false,
            Expr::Seq { members, .. } | Expr::Choice { members } => {
                members.iter().any(|member| self.has_empty_repeat(member))
            }
            Expr::Repeat { content, .. } => {
                self.is_nullable(content) || self.has_empty_repeat(content)
            }
            Expr::Optional { content } => self.has_empty_repeat(content),
            Expr::Operators { operand, .. } => self.has_empty_repeat(operand),
        }
    }

    fn solve_nullable_and_first(&mut self, rules: &[CompiledRule]) {
        let mut is_changing = true;
        while is_changing {
            is_changing = false;
            for (i_rule, rule) in rules.iter().enumerate() {
                let is_nullable = self.is_nullable(&rule.body);
                let first = self.first_of(&rule.body);
                let is_same = self.nullable.get(i_rule) == Some(&is_nullable)
                    && self.first.get(i_rule) == Some(&first);
                if is_same {
                    continue;
                }
                is_changing = true;
                if let Some(slot) = self.nullable.get_mut(i_rule) {
                    *slot = is_nullable;
                }
                if let Some(slot) = self.first.get_mut(i_rule) {
                    *slot = first;
                }
            }
        }
    }

    fn solve_follow(&mut self, rules: &mut [CompiledRule]) {
        let mut is_changing = true;
        while is_changing {
            let before = self.follow.clone();
            for (i_rule, rule) in rules.iter_mut().enumerate() {
                let after = self.follow.get(i_rule).cloned().unwrap_or_default();
                self.follow_in(&mut rule.body, &after);
            }
            is_changing = before != self.follow;
        }
    }
}

fn is_list_of_rules(content: &Expr) -> bool {
    match content {
        Expr::Rule { .. } => true,
        Expr::Choice { members } => members.iter().all(is_list_of_rules),
        _ => false,
    }
}

/// Whether there is a way from `rule` back to a rule of `path` through left edges; `path` is then
/// that cycle.
fn find_cycle(edges: &[Set], rule: usize, path: &mut Vec<usize>, done: &mut Set) -> bool {
    if let Some(start) = path.iter().position(|seen| *seen == rule) {
        path.drain(..start);
        path.push(rule);
        return true;
    }
    if !done.insert(rule) {
        return false;
    }
    path.push(rule);
    for next in edges.get(rule).into_iter().flatten() {
        if find_cycle(edges, *next, path, done) {
            return true;
        }
    }
    path.pop();
    false
}

fn check_left_recursion(facts: &Facts, rules: &[CompiledRule]) -> Result<(), String> {
    let edges: Vec<Set> = rules
        .iter()
        .map(|rule| {
            let mut out = Set::new();
            facts.left_edge(&rule.body, &mut out);
            out
        })
        .collect();
    let mut done = Set::new();
    for i_rule in 0..rules.len() {
        let mut path = Vec::new();
        if find_cycle(&edges, i_rule, &mut path, &mut done) {
            let names: Vec<&str> = path
                .iter()
                .filter_map(|index| rules.get(*index))
                .map(|rule| rule.name.as_str())
                .collect();
            return Err(format!(
                "rules.{}: left recursion ({}) would never end; write binary operators with operators(), or lists with repeat()",
                names.first().copied().unwrap_or_default(),
                names.join(" -> ")
            ));
        }
    }
    Ok(())
}

/// Checks the rules end, and annotates every list of rules with what may follow it.
pub(super) fn analyze(rules: &mut [CompiledRule]) -> Result<(), String> {
    let mut facts = Facts {
        nullable: vec![false; rules.len()],
        first: vec![Set::new(); rules.len()],
        follow: vec![Set::new(); rules.len()],
    };
    facts.solve_nullable_and_first(rules);
    if let Some(rule) = rules.iter().find(|rule| facts.has_empty_repeat(&rule.body)) {
        return Err(format!(
            "rules.{}: repeat() of something that can match nothing never ends; make its content match a token",
            rule.name
        ));
    }
    check_left_recursion(&facts, rules)?;
    facts.solve_follow(rules);
    Ok(())
}
