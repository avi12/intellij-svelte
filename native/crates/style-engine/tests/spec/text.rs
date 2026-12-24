//! What each value of the text properties writes for the host.

use serde_json::{json, Value};
use style_engine::values::explain_declaration;

use crate::support::{contains, refused, styled, translated, wire_of, Dom, Styling};

fn check(cases: &[(&str, &str, Value)]) {
    for (property, value, expected) in cases {
        assert_eq!(
            &translated(property, value),
            expected,
            "{property}: {value}"
        );
    }
}

#[test]
fn fonts_and_their_features() {
    check(&[
        ("font-size", "medium", json!({"fontSize": 13})),
        ("font-size", "150%", json!({"fontSize": 19.5})),
        (
            "font-style",
            "oblique 20deg",
            json!({"fontStyle": "italic", "fontSlant": 20}),
        ),
        ("font-style", "oblique", json!({"fontStyle": "italic"})),
        ("font-width", "condensed", json!({"fontWidth": 75})),
        ("font-stretch", "87.5%", json!({"fontWidth": 87.5})),
        (
            "font-family",
            "Inter, system-ui, monospace",
            json!({"fontFamily": "Inter", "fontFamilies": ["Inter", "system-ui", "Monospaced"]}),
        ),
        (
            "font-variant-numeric",
            "tabular-nums slashed-zero",
            json!({"fontNumeric": ["tnum=1", "zero=1"]}),
        ),
        (
            "font-variant-ligatures",
            "no-common-ligatures",
            json!({"fontLigatures": ["liga=0", "clig=0"]}),
        ),
        (
            "font-feature-settings",
            "\"smcp\", 'ss01' off, \"cv02\" 3",
            json!({"fontFeatures": ["smcp=1", "ss01=0", "cv02=3"]}),
        ),
        (
            "font-variation-settings",
            "\"wght\" 550",
            json!({"fontVariations": {"wght": 550}}),
        ),
        (
            "font-size-adjust",
            "cap-height 0.7",
            json!({"fontSizeAdjust": "cap-height 0.7"}),
        ),
        (
            "font-size-adjust",
            "from-font",
            json!({"fontSizeAdjust": "ex-height from-font"}),
        ),
    ]);
    let wire = translated(
        "font",
        "italic small-caps 600 condensed 14px/1.5 Inter, serif",
    );
    assert_eq!(wire["fontCaps"], "small-caps");
    assert_eq!(wire["fontWidth"], 75);
    assert_eq!(wire["fontWeight"], 600);
    assert_eq!(wire["lineHeightRatio"], 1.5);
    assert_eq!(translated("font", "small-caption")["fontSize"], 11);
}

#[test]
fn lines_and_their_breaks() {
    check(&[
        ("white-space", "pre-line", json!({"whiteSpace": "pre-line"})),
        (
            "text-wrap",
            "balance",
            json!({"textWrapMode": "wrap", "textWrapStyle": "balance"}),
        ),
        (
            "overflow-wrap",
            "anywhere",
            json!({"overflowWrap": "anywhere"}),
        ),
        ("line-clamp", "3", json!({"lineClamp": 3})),
        (
            "text-overflow",
            "ellipsis",
            json!({"textOverflow": [null, "\u{2026}"]}),
        ),
        (
            "text-overflow",
            "clip \" >\"",
            json!({"textOverflow": [null, " >"]}),
        ),
        (
            "text-indent",
            "2px hanging",
            json!({"textIndent": 2, "textIndentMode": "hanging"}),
        ),
        ("text-indent", "10%", json!({"textIndent": "10%"})),
        ("tab-size", "4", json!({"tabSize": 4})),
        ("tab-size", "24px", json!({"tabSize": "24px"})),
        ("vertical-align", "-2px", json!({"verticalAlign": -2})),
        (
            "text-box",
            "trim-both cap alphabetic",
            json!({"textBoxTrim": "trim-both", "textBoxEdge": "cap alphabetic"}),
        ),
        (
            "hyphenate-character",
            "\"\\2022\"",
            json!({"hyphenateCharacter": "\u{2022}"}),
        ),
        (
            "hanging-punctuation",
            "first last",
            json!({"hangingPunctuation": "first last"}),
        ),
        ("break-before", "always", json!({"breakBefore": "column"})),
        (
            "break-after",
            "avoid-column",
            json!({"breakAfter": "avoid"}),
        ),
        ("break-inside", "avoid", json!({})),
    ]);
}

#[test]
fn what_is_drawn_with_a_text() {
    check(&[
        (
            "text-decoration",
            "underline wavy red 2px",
            json!({
                "textDecoration": "underline", "textDecorationStyle": "wavy",
                "textDecorationColor": "#ff0000", "textDecorationThickness": 2
            }),
        ),
        (
            "text-decoration-line",
            "underline overline",
            json!({"textDecoration": "underline overline"}),
        ),
        (
            "text-decoration-inset",
            "2px",
            json!({"textDecorationInset": [2, 2]}),
        ),
        (
            "text-underline-offset",
            "10%",
            json!({"textUnderlineOffset": "10%"}),
        ),
        (
            "text-emphasis",
            "open dot blue",
            json!({"textEmphasisStyle": "\u{25e6}", "textEmphasisColor": "#0000ff"}),
        ),
        (
            "-webkit-text-stroke",
            "thin red",
            json!({"textStrokeWidth": 1, "textStrokeColor": "#ff0000"}),
        ),
        (
            "writing-mode",
            "tb-rl",
            json!({"writingMode": "vertical-rl"}),
        ),
        (
            "glyph-orientation-vertical",
            "0deg",
            json!({"textOrientation": "upright"}),
        ),
        ("initial-letter", "3", json!({"initialLetter": [3, 3]})),
        (
            "initial-letter",
            "3 raise",
            json!({"initialLetter": [3, 1]}),
        ),
    ]);
}

#[test]
fn a_relative_value_reads_the_text_above() {
    let css = ".up { font-size: 20px; font-weight: 700; color: #0000ff; direction: rtl; text-align: start }
        .in { font-size: 80%; font-weight: lighter; color: currentColor; text-align: match-parent }
        .more { font: bolder larger serif }";
    let mut dom = Dom::default();
    let above_id = dom.classed("panel", "up", None);
    let inner = dom.classed("label", "in", Some(above_id));
    let more = dom.classed("label", "more", Some(above_id));
    let above = Styling::from_css(css).compute(&dom, above_id);
    let below = |id| {
        let mut styling = Styling::from_css(css);
        styling.parent = Some(&above.style);
        serde_json::from_str::<Value>(&styling.compute(&dom, id).style.wire.to_json()).unwrap()
    };
    let wire = below(inner);
    assert_eq!(wire["fontSize"], 16);
    assert_eq!(wire["fontWeight"], 400);
    assert_eq!(wire["color"], "#0000ff");
    assert_eq!(wire["textAlign"], "right");
    let wire = below(more);
    assert_eq!(wire["fontSize"], 24);
    assert_eq!(wire["fontWeight"], 900);
}

#[test]
fn a_shorthand_puts_back_what_it_leaves_out() {
    let mut dom = Dom::default();
    let label = dom.classed("label", "a", None);
    let css = ".a { font-variant-caps: small-caps; text-decoration-color: red; text-wrap: nowrap; text-indent: 2px hanging }
        label.a { font: 14px Inter; text-decoration: underline; white-space: normal; text-indent: 4px }";
    let wire = styled(css, &dom, label);
    for key in [
        "fontCaps",
        "textDecorationColor",
        "textWrapMode",
        "textIndentMode",
    ] {
        assert!(wire.get(key).is_none(), "{key}");
    }
}

#[test]
fn the_faces_of_a_family_go_to_the_host() {
    let css = "@font-face { font-family: Mine; src: url(\"/latin.ttf\"); unicode-range: U+0-7F; font-weight: 100 900 }
        @font-face { font-family: Mine; src: local(\"Noto\"), url(\"/greek.ttf\"); unicode-range: U+370-3FF; size-adjust: 110% }
        @font-feature-values Mine { @styleset { nice: 3 } }
        @font-palette-values --dusk { font-family: Mine; base-palette: dark; override-colors: 1 rgb(255 0 0) }
        .a { font-family: Mine, serif; font-variant-alternates: styleset(nice); font-palette: --dusk }";
    let mut dom = Dom::default();
    let label = dom.classed("label", "a", None);
    let wire = styled(css, &dom, label);
    let faces = wire["fontFaces"].as_array().unwrap();
    assert_eq!(faces.len(), 2);
    let greek = faces
        .iter()
        .find(|face| face["file"] == "/greek.ttf")
        .unwrap();
    assert_eq!(greek["locals"], json!(["Noto"]));
    assert_eq!(greek["ranges"], json!([[0x370, 0x3ff]]));
    assert_eq!(greek["sizeAdjust"], 1.1);
    assert_eq!(wire["fontAlternates"], json!(["ss03=1"]));
    assert_eq!(wire["fontPalette"]["base"], "dark");
    assert_eq!(wire["fontPalette"]["colors"], json!([[1, -65536]]));
}

#[test]
fn a_line_of_a_panel_is_drawn_under_the_texts_in_it() {
    let css = ".done { text-decoration: line-through; color: #808080 }
        .link { text-decoration: underline wavy #ff0000 } .off { text-decoration: none; color: #000000 }
        .out { position: absolute }";
    let mut dom = Dom::default();
    let row = dom.classed("panel", "done", None);
    let inner = dom.classed("panel", "in", Some(row));
    let above = Styling::from_css(css).compute(&dom, row);
    let mut styling = Styling::from_css(css);
    styling.parent = Some(&above.style);
    let between = styling.compute(&dom, inner);
    let mut drawn = |tag: &str, class: &str| {
        let child = dom.classed(tag, class, Some(inner));
        let mut styling = Styling::from_css(css);
        styling.parent = Some(&between.style);
        wire_of(&styling.compute(&dom, child))
    };
    let label = drawn("label", "off");
    assert_eq!(label["textDecoration"], "line-through");
    assert_eq!(label["textDecorationColor"], "#808080");
    let link = drawn("link", "link");
    assert_eq!(link["textDecoration"], "underline line-through");
    assert_eq!(link["textDecorationStyle"], "wavy");
    assert!(drawn("button", "in").get("textDecoration").is_none());
    assert!(drawn("label", "out").get("textDecoration").is_none());
}

#[test]
fn an_installed_font_cannot_be_changed() {
    let mut dom = Dom::default();
    let label = dom.classed("label", "a", None);
    let rule = ".a { font-family: Mine; font-variation-settings: \"wght\" 550 }";
    let problems = Styling::from_css(rule).compute(&dom, label).problems;
    contains(&problems.join("\n"), "name it in an @font-face");
    let shipped = format!("@font-face {{ font-family: Mine; src: url(\"/a.ttf\") }} {rule}");
    let problems = Styling::from_css(&shipped).compute(&dom, label).problems;
    assert!(problems.is_empty(), "{problems:?}");
}

#[test]
fn two_palettes_are_mixed() {
    let css = "@font-palette-values --night { font-family: Mine; base-palette: 1 }
        .a { font-family: Mine; font-palette: palette-mix(in oklab, light, --night 25%) }
        .b { font-family: Mine; font-palette: palette-mix(in srgb, --gone, dark) }";
    let mut dom = Dom::default();
    let first = dom.classed("label", "a", None);
    let second = dom.classed("label", "b", None);
    assert_eq!(
        styled(css, &dom, first)["fontPalette"],
        json!({"mix": ["light", {"base": 1, "colors": []}], "share": 0.25, "isOklab": true})
    );
    assert_eq!(
        styled(css, &dom, second)["fontPalette"],
        json!({"mix": [null, "dark"], "share": 0.5, "isOklab": false})
    );
    contains(
        &refused("font-palette", "palette-mix(in lch, light, dark)"),
        "in oklab",
    );
    contains(
        &refused("font-palette", "palette-mix(in srgb, light)"),
        "two palettes",
    );
}

#[test]
fn what_no_text_can_have_is_explained() {
    for (property, value, reason) in [
        ("orphans", "2", "prints no pages"),
        ("break-after", "page", "prints no pages"),
        ("page-break-inside", "avoid", "prints no pages"),
        ("ruby-position", "over", "no <ruby>"),
        (
            "text-decoration-line",
            "blink",
            "taken out of every browser",
        ),
        ("vertical-align", "hanging", "baselines"),
        ("word-break", "auto-phrase", "dictionary"),
        ("font-size", "math", "MathML"),
    ] {
        let problem = explain_declaration(property, value).unwrap_or_default();
        assert!(
            problem.contains("cannot work here"),
            "{property}: {value} {problem}"
        );
        assert!(problem.contains(reason), "{property}: {value} {problem}");
    }

    for (property, value) in [
        ("font-variant-caps", "tiny"),
        ("text-wrap", "wrap wrap"),
        ("text-overflow", "clip clip clip"),
        ("font-feature-settings", "smcp"),
        ("text-emphasis-style", "square"),
        ("initial-letter", "0"),
        ("counter-reset", "3"),
        ("quotes", "\"a\""),
    ] {
        let problem = explain_declaration(property, value).unwrap_or_default();
        assert!(
            !problem.is_empty() && !problem.contains("cannot work"),
            "{property}: {value} {problem}"
        );
    }
}

#[test]
fn a_control_keeps_its_own_alignment_and_wrapping() {
    let css = ".up { text-align: center; white-space: nowrap; line-break: anywhere }
        .asks { text-align: inherit }";
    let mut dom = Dom::default();
    let above_id = dom.classed("panel", "up", None);
    let label = dom.classed("label", "a", Some(above_id));
    let area = dom.classed("text-area", "a", Some(above_id));
    let asking = dom.classed("text-field", "asks", Some(above_id));
    let above = Styling::from_css(css).compute(&dom, above_id);
    let below = |id| {
        let mut styling = Styling::from_css(css);
        styling.parent = Some(&above.style);
        serde_json::from_str::<Value>(&styling.compute(&dom, id).style.wire.to_json()).unwrap()
    };
    assert_eq!(below(label)["textAlign"], "center");
    assert!(below(area).get("textAlign").is_none());
    assert!(below(area).get("whiteSpace").is_none());
    assert_eq!(below(area)["lineBreak"], "anywhere");
    assert_eq!(below(asking)["textAlign"], "center");
}

#[test]
fn what_an_input_or_a_list_cannot_draw_is_said() {
    for (tag, declaration) in [
        ("text-field", "text-decoration-style: wavy"),
        ("text-area", "hyphens: manual"),
        ("text-field", "word-break: break-all"),
        ("list", "overflow-wrap: anywhere"),
    ] {
        let mut dom = Dom::default();
        let id = dom.classed(tag, "a", None);
        let css = format!(".a {{ {declaration} }}");
        let problems = Styling::from_css(&css)
            .compute(&dom, id)
            .problems
            .join("\n");
        contains(&problems, "cannot");
    }
}
