//! The text properties.

use style_engine::values::explain_declaration;
use style_engine::values::property_of;

use crate::support::styled;
use crate::support::Dom;

fn explained(property: &str, value: &str) -> String {
    explain_declaration(property, value).unwrap_or_default()
}

#[test]
fn reads_the_text_properties() {
    for (property, value) in [
        ("text-align", "center"),
        ("text-decoration", "line-through"),
        ("letter-spacing", "-0.5px"),
        ("letter-spacing", "normal"),
        ("white-space", "nowrap"),
        ("font", "italic 600 14px \"JetBrains Mono\", monospace"),
        ("font", "13px sans-serif"),
    ] {
        assert_eq!(
            explain_declaration(property, value),
            None,
            "{property}: {value}"
        );
    }
}

#[test]
fn rejects_what_it_cannot_read() {
    assert!(explained("font", "bold").contains("<size>px <family>"));
    assert!(explained("font", "14px").contains("<size>px <family>"));
    assert!(explained("letter-spacing", "1fr").contains("length in px"));
    assert!(explained("text-align", "justify").contains("not supported"));
}

#[test]
fn gives_every_control_a_box() {
    let tags = property_of("border").and_then(|property| property.applies_to);
    for tag in [
        "label",
        "combo-box",
        "check-box",
        "tree",
        "table",
        "search-field",
    ] {
        assert!(tags.is_some_and(|tags| tags.contains(&tag)), "{tag}");
    }
}

#[test]
fn a_family_of_a_font_face_comes_with_the_closest_file() {
    let css = "@font-face { font-family: \"Mine\"; src: url(\"/f/regular.ttf\") }
        @font-face { font-family: Mine; font-weight: 700; src: url(a.woff2), url(\"/f/bold.otf\") }
        .a { font-family: mine, serif } .b { font-family: Mine; font-weight: 600 }";
    let mut dom = Dom::default();
    let regular = dom.classed("label", "a", None);
    let bold = dom.classed("label", "b", None);
    assert_eq!(styled(css, &dom, regular)["fontFile"], "/f/regular.ttf");
    assert_eq!(styled(css, &dom, bold)["fontFile"], "/f/bold.otf");
}
