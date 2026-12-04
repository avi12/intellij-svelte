//! What a theme file's options become, and what is refused, in the words the build prints.

#![expect(
    clippy::unwrap_used,
    clippy::indexing_slicing,
    reason = "an answer of another shape should fail the test"
)]

use serde_json::{json, Value};
use theme_engine::entry::{build_themes_json, read_theme_style_json};
use theme_engine::Result;

const FILE: &str = "/app/entrypoints/dusk.theme.ts";
const STYLE_FILE: &str = "/app/entrypoints/dusk.theme.svelte";

fn build(theme: &Value) -> Result<Vec<Value>> {
    let input = json!([{
        "theme": theme,
        "entrypointName": "dusk",
        "pluginId": "com.example.dusk",
        "vendor": "Example",
        "file": FILE,
    }]);
    let answer = build_themes_json(&input.to_string())?;
    let mut files: Vec<Vec<Value>> = serde_json::from_str(&answer)?;
    Ok(files.remove(0))
}

fn refusal(theme: &Value) -> String {
    build(theme).unwrap_err().to_string()
}

fn style(css: &str) -> Result<Value> {
    let input = json!({ "source": format!("<style>{css}</style>"), "file": STYLE_FILE });
    Ok(serde_json::from_str(&read_theme_style_json(
        &input.to_string(),
    )?)?)
}

fn assert_says(message: &str, expected: &str) {
    assert!(message.contains(expected), "{message}\nlacks {expected}");
}

#[test]
fn a_theme_with_is_dark_is_one_theme_named_as_the_entrypoint_with_no_scheme() {
    let themes = build(&json!({
        "name": "Toy Dusk",
        "isDark": true,
        "parent": "Darcula",
        "ui": { "Button.default.startBackground": "light-dark(#ffffff, #5b7fd6)" },
    }))
    .unwrap();
    assert_eq!(themes.len(), 1);
    assert_eq!(themes[0]["themePath"], "/themes/dusk.theme.json");
    assert_eq!(themes[0].get("colorSchemePath"), None);
    assert_eq!(themes[0].get("schemeXml"), None);
    assert_eq!(
        themes[0]["json"],
        json!({
            "name": "Toy Dusk",
            "dark": true,
            "author": "Example",
            "parentTheme": "Darcula",
            "ui": { "Button.default.startBackground": "#5b7fd6" },
        })
    );
}

#[test]
fn a_key_the_ide_does_not_document_is_refused_naming_the_file_and_the_key() {
    let message = refusal(&json!({
        "name": "X",
        "isDark": true,
        "ui": { "Button.nope": "#ffffff" },
    }));
    assert_says(&message, "dusk.theme.ts: ui has no key \"Button.nope\"");
}

#[test]
fn an_option_no_theme_has_is_refused_naming_the_file_and_the_option() {
    let message = refusal(&json!({ "name": "X", "colour": {} }));
    assert_says(&message, "dusk.theme.ts: unknown field `colour`");
}

#[test]
fn a_value_that_is_no_colour_is_refused_with_the_ways_to_write_one() {
    let message = refusal(&json!({
        "name": "X",
        "isDark": true,
        "ui": { "ProgressBar.progressColor": "#12" },
    }));
    assert_says(
        &message,
        "ui[\"ProgressBar.progressColor\"] is \"#12\", which is not a colour: write #rrggbb",
    );
}

#[test]
fn the_editor_scheme_refuses_transparency_two_effects_and_an_unknown_font_style() {
    let cases = [
        (
            json!({ "foreground": "#11223344" }),
            "no transparency here: write #rrggbb",
        ),
        (
            json!({ "effects": { "wave": "#ff0000", "underline": "#ff0000" } }),
            "effects needs exactly one of",
        ),
        (json!({ "fontStyle": "heavy" }), "fontStyle is \"heavy\""),
    ];
    for (attribute, expected) in cases {
        let message = refusal(&json!({
            "name": "X",
            "isDark": true,
            "editorScheme": { "attributes": { "DEFAULT_KEYWORD": attribute } },
        }));
        assert_says(&message, expected);
    }
}

#[test]
fn a_parent_that_is_none_of_the_ides_themes_and_a_missing_name_are_refused() {
    let message = refusal(&json!({ "name": "X", "parent": "Nope" }));
    assert_says(
        &message,
        "parent is \"Nope\", which is none of the IDE's themes",
    );
    assert_says(&refusal(&json!({})), "a theme file exports its options");
}

#[test]
fn backgrounds_are_copied_into_the_plugin_and_icon_colours_become_the_colour_palette() {
    let themes = build(&json!({
        "name": "Dusk",
        "isDark": true,
        "colors": { "accent": "#3574f0" },
        "background": { "image": "images/hills.PNG" },
        "iconColors": { "Actions.Red": "accent" },
    }))
    .unwrap();
    assert_eq!(
        themes[0]["files"],
        json!([{ "source": "images/hills.PNG", "resource": "/themes/dusk-background.png" }])
    );
    assert_eq!(
        themes[0]["json"]["icons"],
        json!({ "ColorPalette": { "Actions.Red": "#3574f0" } })
    );
    let message = refusal(&json!({ "name": "Dusk", "background": { "image": "hills.gif" } }));
    assert_says(&message, "background.image");
}

#[test]
fn a_theme_names_a_parent_and_a_scheme_per_side_its_own_icons_and_keeps_its_id() {
    let themes = build(&json!({
        "name": "Dusk",
        "id": "com.example.kept",
        "parent": { "light": "Islands Light", "dark": "Islands Dark" },
        "editorScheme": { "light": "schemes/day.icls", "dark": "schemes/night.xml" },
        "ui": { "ToolWindow.background": "#101010" },
        "icons": { "/actions/compile.svg": "icons/factory.svg" },
    }))
    .unwrap();
    let (light, dark) = (&themes[0], &themes[1]);
    assert_eq!(light["id"], "com.example.kept-light");
    assert_eq!(dark["json"]["parentTheme"], "Islands Dark");
    assert_eq!(dark["json"]["editorScheme"], "/colorSchemes/dusk-dark.xml");
    assert_eq!(dark["colorSchemePath"], "/colorSchemes/dusk-dark");
    assert_eq!(
        dark["json"]["ui"],
        json!({ "Island.borderColor": "#101010", "ToolWindow.background": "#101010" })
    );
    let sources: Vec<&Value> = dark["files"]
        .as_array()
        .unwrap()
        .iter()
        .map(|file| &file["source"])
        .collect();
    assert_eq!(sources, ["icons/factory.svg", "schemes/night.xml"]);
}

#[test]
fn a_background_picture_is_named_without_a_leading_slash() {
    let themes = build(&json!({
        "name": "Dusk",
        "isDark": true,
        "background": { "image": "images/hills.png" },
    }))
    .unwrap();
    assert_eq!(
        themes[0]["json"]["background"],
        json!({
            "image": "themes/dusk-background.png",
            "transparency": 15,
            "fill": "scale",
            "anchor": "center",
        })
    );
}

#[test]
fn a_bevel_points_the_borders_at_the_hosts_and_ids_may_be_given_per_side() {
    let themes = build(&json!({
        "name": "Cyberpunk",
        "id": { "light": "CyberpunkLight", "dark": "CyberpunkDark" },
        "bevel": { "size": 7, "width": 2, "buttonPadding": "3,14,3,14" },
    }))
    .unwrap();
    assert_eq!(themes[0]["id"], "CyberpunkLight");
    assert_eq!(themes[1]["id"], "CyberpunkDark");
    let components = themes[1]["json"]["ui"].as_object().unwrap();
    let bevelled: Vec<(&str, Value)> = components
        .iter()
        .filter(|(key, _)| *key == "Button.border" || key.starts_with("IntellijSvelte"))
        .map(|(key, value)| (key.as_str(), value.clone()))
        .collect();
    assert_eq!(
        bevelled,
        [
            (
                "Button.border",
                json!("com.avi12.intellijsvelte.themes.BevelBorder")
            ),
            ("IntellijSvelte.bevel.size", json!(7)),
            ("IntellijSvelte.bevel.width", json!(2)),
            ("IntellijSvelte.bevel.buttonInsets", json!("3,14,3,14")),
        ]
    );
}

#[test]
fn undocumented_keys_pass_unchecked_and_a_colour_may_be_none_or_one_sided() {
    let themes = build(&json!({
        "name": "Dusk",
        "colors": { "accent": "#3574f0", "deep": { "dark": "#101010" } },
        "ui": {
            "Window.undecorated.border": { "light": "1,1,1,1,ffffff", "dark": "1,1,1,1,000000" },
        },
        "editorScheme": { "colors": { "SELECTION_FOREGROUND": "none" } },
        "undocumented": {
            "ui": { "Popup.Border.color": "accent" },
            "editorColors": { "PROMOTION_PANE": "#202020" },
            "editorAttributes": {
                "DEFAULT_INSTANCE_METHOD": {
                    "foreground": "accent",
                    "effects": { "underline": "accent" },
                },
            },
        },
    }))
    .unwrap();
    let (light, dark) = (&themes[0], &themes[1]);
    assert_eq!(light["json"]["colors"], json!({ "accent": "#3574f0" }));
    assert_eq!(
        dark["json"]["ui"],
        json!({ "Window.undecorated.border": "1,1,1,1,000000", "Popup.Border.color": "accent" })
    );
    assert_eq!(
        dark["scheme"]["colors"],
        json!({ "SELECTION_FOREGROUND": "", "PROMOTION_PANE": "202020" })
    );
    assert_eq!(
        dark["scheme"]["attributes"].as_array().unwrap().last(),
        Some(&json!({
            "name": "DEFAULT_INSTANCE_METHOD",
            "foreground": "3574f0",
            "effectType": 1,
            "effectColor": "3574f0",
        }))
    );
}

#[test]
fn a_stylesheet_gives_the_palette_the_components_the_editor_and_the_pictures() {
    let said = style(
        r#"
        :root { --accent: light-dark(#3574f0, #548af7); background-image: url("a.png"); opacity: 20%; }
        * { selectionBackground: var(--accent); }
        Button.default, ProgressBar { startBackground: var(--accent); }
        Button { arc: 6; }
        ::editor { CARET_COLOR: var(--accent); }
        ::editor(DEFAULT_KEYWORD) { font-weight: bold; text-decoration: underline wavy #ff0000; }
        "#,
    )
    .unwrap();
    assert_eq!(
        said,
        json!({
            "colors": { "accent": "light-dark(#3574f0, #548af7)" },
            "ui": {
                "Button.default.startBackground": "accent",
                "ProgressBar.startBackground": "accent",
                "Button.arc": 6,
                "*": { "selectionBackground": "accent" },
            },
            "editorScheme": {
                "colors": { "CARET_COLOR": "accent" },
                "attributes": {
                    "DEFAULT_KEYWORD": { "effects": { "wave": "#ff0000" }, "fontStyle": "bold" },
                },
            },
            "background": { "image": "a.png", "opacity": 20 },
        })
    );
}

#[test]
fn what_a_theme_cannot_hold_is_refused_naming_the_file() {
    let cases = [
        (
            ".row { color: red; }",
            "dusk.theme.svelte: \".row\" is no selector",
        ),
        ("@media print {}", "@media is not part of a theme"),
        (
            "::editor(DEFAULT_KEYWORD) { margin: 0; }",
            "has no property \"margin\"",
        ),
    ];
    for (css, expected) in cases {
        assert_says(&style(css).unwrap_err().to_string(), expected);
    }
}
