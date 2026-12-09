use serde_json::{json, Value};

use crate::grammar::{compile, compile_json, Lexer};

fn grammar(tokens: &Value, rules: &Value) -> String {
    json!({ "key": "grammar", "grammar": { "tokens": tokens, "rules": rules } }).to_string()
}

fn token(name: &str, source: &str) -> Value {
    json!({ "name": name, "pattern": { "source": source, "flags": "" }, "isSkipped": false, "color": null })
}

fn rule(name: &str, body: &Value) -> Value {
    json!({ "name": name, "body": body })
}

fn reference(name: &str) -> Value {
    json!({ "type": "ref", "name": name })
}

fn refusal(input: &str) -> String {
    compile_json(input).map_or_else(|error| error.to_string(), |_| String::new())
}

/// The longest token at the start of `text`, as the host's lexer finds it.
fn longest(lexer: &Lexer, text: &str) -> Option<(i64, usize)> {
    let mut state = 0_usize;
    let mut found = None;
    for (i_char, character) in text.chars().enumerate() {
        let code_point = u32::from(character);
        let interval = lexer
            .interval_starts
            .partition_point(|start| *start <= code_point)
            - 1;
        let class = lexer.interval_classes.get(interval)?;
        let row = lexer.transitions.get(state * lexer.class_count + class)?;
        let Ok(next) = usize::try_from(*row) else {
            break;
        };
        state = next;
        let ended = *lexer.accepts.get(state)?;
        let is_end = ended >= 0;
        if is_end {
            found = Some((ended, i_char + 1));
        }
    }
    found
}

fn lexer_of(tokens: &Value, literal: &str) -> crate::error::Result<Lexer> {
    let input = serde_json::from_value(json!({
        "tokens": tokens,
        "rules": [rule("file", &json!({ "type": "literal", "value": literal }))],
    }))?;
    Ok(compile(&input, &[], "grammar")?.lexer)
}

#[test]
fn a_literal_wins_a_tie_and_the_longest_match_wins() -> crate::error::Result<()> {
    let lexer = lexer_of(&json!([token("identifier", r"[A-Za-z_]\w*")]), "let")?;
    assert_eq!(longest(&lexer, "let x"), Some((0, 3)));
    assert_eq!(longest(&lexer, "lettuce"), Some((1, 7)));
    assert_eq!(longest(&lexer, "?"), None);
    Ok(())
}

#[test]
fn a_lazy_quantifier_ends_at_the_first_end() -> crate::error::Result<()> {
    let lexer = lexer_of(&json!([token("comment", r"/\*[\s\S]*?\*/")]), ";")?;
    assert_eq!(longest(&lexer, "/* a */ b */"), Some((1, 7)));
    Ok(())
}

#[test]
fn javascript_classes_keep_their_meaning() -> crate::error::Result<()> {
    let lexer = lexer_of(&json!([token("word", r"[\w&[]+"), token("any", ".")]), ";")?;
    assert_eq!(longest(&lexer, "a&[1"), Some((1, 4)));
    assert_eq!(longest(&lexer, "\u{e9}"), Some((2, 1)));
    assert_eq!(longest(&lexer, "\n"), None);
    Ok(())
}

#[test]
fn left_recursion_is_refused_with_the_way_out() {
    let body = json!({ "type": "seq", "members": [reference("file"), reference("n")] });
    let message = refusal(&grammar(
        &json!([token("n", "1")]),
        &json!([rule("file", &body)]),
    ));
    assert!(
        message.contains("left recursion (file -> file)"),
        "{message}"
    );
    assert!(message.contains("operators()"), "{message}");
}

#[test]
fn mistakes_name_the_place() {
    let unknown = refusal(&grammar(
        &json!([]),
        &json!([rule("file", &reference("nope"))]),
    ));
    assert_eq!(
        unknown,
        "grammar: rules.file: \"nope\" is not a token or a rule of the grammar"
    );
    let file = json!([rule("file", &reference("n"))]);
    let empty = refusal(&grammar(&json!([token("n", "1*")]), &file));
    assert!(empty.starts_with("grammar: tokens.n:"), "{empty}");
    let anchor = refusal(&grammar(&json!([token("n", "^1")]), &file));
    assert!(anchor.contains("anchors"), "{anchor}");
}

#[test]
fn unknown_input_is_refused() {
    let body = json!({ "type": "literal", "value": "a", "extra": 1 });
    assert!(refusal(&grammar(&json!([]), &json!([rule("file", &body)]))).contains("extra"));
}

#[test]
fn a_list_of_rules_knows_what_follows_it() -> crate::error::Result<()> {
    let block = json!({ "type": "seq", "members": [
        { "type": "literal", "value": "{" },
        { "type": "cut" },
        { "type": "repeat", "content": reference("item"), "min": 0 },
        { "type": "literal", "value": "}" },
    ] });
    let rules = json!([
        rule("file", &reference("block")),
        rule("block", &block),
        rule("item", &json!({ "type": "literal", "value": "x" })),
    ]);
    let tables: Value = serde_json::from_str(&compile_json(&grammar(&json!([]), &rules))?)?;
    assert_eq!(tables.pointer("/rules/1/body/commit"), Some(&json!(1)));
    // "}" is the second literal
    assert_eq!(
        tables.pointer("/rules/1/body/members/1/follow"),
        Some(&json!([1]))
    );
    Ok(())
}

fn with_features(features: &Value) -> String {
    let tokens = json!([token("name", "[a-z]+")]);
    let rules = json!([
        rule("file", &reference("set")),
        rule("set", &reference("name"))
    ]);
    let mut input = json!({ "tokens": tokens, "rules": rules });
    if let (Some(grammar), Some(more)) = (input.as_object_mut(), features.as_object()) {
        grammar.extend(more.clone());
    }
    json!({ "key": "grammar", "grammar": input }).to_string()
}

#[test]
fn a_name_that_would_do_nothing_is_refused() {
    let cases = [
        (
            json!({ "declarations": [{ "rule": "file", "name": "name" }] }),
            "declarations: \"file\" makes no node",
        ),
        (
            json!({ "declarations": [{ "rule": "set", "name": "set" }] }),
            "\"set\" is not a token",
        ),
        (json!({ "exports": ["set"] }), "\"set\" declares nothing"),
        (
            json!({ "format": { "spaceAfter": ["="] } }),
            "format.spaceAfter: \"=\" is not a literal",
        ),
    ];
    for (features, expected) in cases {
        let message = refusal(&with_features(&features));
        assert!(message.contains(expected), "{message}");
    }
}

#[test]
fn compiles_wrapping_alignment_and_the_template_language() -> Result<(), Box<dyn std::error::Error>>
{
    let input = r#"{"key": "toy", "bracePairs": [], "grammar": {
        "tokens": [{"name": "text", "pattern": {"source": "[a-z]+", "flags": ""}, "isSkipped": false, "color": null}],
        "rules": [
            {"name": "file", "isHidden": false, "body": {"type": "ref", "name": "list"}},
            {"name": "list", "isHidden": false, "body": {"type": "ref", "name": "text"}}
        ],
        "format": {"wrap": {"list": "chopDown"}, "align": ["list"]},
        "template": {"content": "text", "language": "HTML"}
    }}"#;
    let compiled: Value = serde_json::from_str(&compile_json(input)?)?;
    assert_eq!(
        compiled.pointer("/format/wrap/list"),
        Some(&"chopDown".into())
    );
    assert_eq!(compiled.pointer("/format/align/0"), Some(&"list".into()));
    assert_eq!(compiled.pointer("/template/language"), Some(&"HTML".into()));
    let refused = compile_json(&input.replace("\"content\": \"text\"", "\"content\": \"nope\""));
    assert!(refused.is_err_and(|error| error.to_string().contains("template.content")));
    Ok(())
}
