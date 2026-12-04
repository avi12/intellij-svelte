//! The text of a `.theme.json` and of the editor colour scheme a theme points at.

use serde_json::Value;

use crate::json::{stringify_indented, Object};
use crate::model::{ResolvedAttribute, ResolvedScheme};

/// The version of the colour scheme format the IDE writes today.
const SCHEME_VERSION: &str = "142";
const DARK_PARENT_SCHEME: &str = "Darcula";
const LIGHT_PARENT_SCHEME: &str = "Default";
const INDENT: &str = "  ";

/// The JSON the IDE loads, ending with a newline.
pub fn render_theme_json(json: &Object) -> String {
    // The object is cloned once into a value; a theme is a few kilobytes
    format!("{}\n", stringify_indented(&Value::Object(json.clone())))
}

fn push_escaped(out: &mut String, text: &str) {
    for character in text.chars() {
        match character {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            other => out.push(other),
        }
    }
}

type Attributes<'a> = [(&'a str, Option<&'a str>)];

// The lines of XML elements as `element` in `src/pipeline/descriptor/xml.ts` writes them.
#[derive(Default)]
struct Xml {
    text: String,
    depth: usize,
}

impl Xml {
    fn start(&mut self, name: &str, attributes: &Attributes<'_>) {
        self.text.push_str(&INDENT.repeat(self.depth));
        self.text.push('<');
        self.text.push_str(name);
        for (key, value) in attributes {
            let Some(value) = value else {
                continue;
            };
            self.text.push(' ');
            self.text.push_str(key);
            self.text.push_str("=\"");
            push_escaped(&mut self.text, value);
            self.text.push('"');
        }
    }

    fn empty(&mut self, name: &str, attributes: &Attributes<'_>) {
        self.start(name, attributes);
        self.text.push_str("/>\n");
    }

    fn parent(&mut self, name: &str, attributes: &Attributes<'_>, body: impl FnOnce(&mut Self)) {
        self.start(name, attributes);
        self.text.push_str(">\n");
        self.depth += 1;
        body(self);
        self.depth -= 1;
        self.text.push_str(&INDENT.repeat(self.depth));
        self.text.push_str("</");
        self.text.push_str(name);
        self.text.push_str(">\n");
    }

    fn option(&mut self, name: &str, value: &str) {
        self.empty("option", &[("name", Some(name)), ("value", Some(value))]);
    }
}

fn push_attribute(xml: &mut Xml, attribute: &ResolvedAttribute) {
    let font_type = attribute.font_type.map(|bits| bits.to_string());
    let effect_type = attribute.effect_type.map(|kind| kind.to_string());
    let options = [
        ("FOREGROUND", attribute.foreground.as_deref()),
        ("BACKGROUND", attribute.background.as_deref()),
        ("FONT_TYPE", font_type.as_deref()),
        ("EFFECT_COLOR", attribute.effect_color.as_deref()),
        ("EFFECT_TYPE", effect_type.as_deref()),
        ("ERROR_STRIPE_COLOR", attribute.error_stripe.as_deref()),
    ];
    let written = [
        ("name", Some(attribute.name.as_str())),
        ("baseAttributes", attribute.inherits_from.as_deref()),
    ];
    let is_bare = options.iter().all(|(_, value)| value.is_none());
    if is_bare {
        xml.empty("option", &written);
        return;
    }

    xml.parent("option", &written, |xml| {
        xml.parent("value", &[], |xml| {
            for (name, value) in options {
                if let Some(value) = value {
                    xml.option(name, value);
                }
            }
        });
    });
}

/// The XML the IDE loads as a bundled colour scheme, ending with a newline.
pub fn render_scheme_xml(scheme: &ResolvedScheme) -> String {
    let parent_scheme = if scheme.is_dark {
        DARK_PARENT_SCHEME
    } else {
        LIGHT_PARENT_SCHEME
    };
    let written = [
        ("name", Some(scheme.name.as_str())),
        ("version", Some(SCHEME_VERSION)),
        ("parent_scheme", Some(parent_scheme)),
    ];
    let mut xml = Xml::default();
    xml.parent("scheme", &written, |xml| {
        if !scheme.colors.is_empty() {
            xml.parent("colors", &[], |xml| {
                for (key, value) in scheme.colors.iter() {
                    xml.option(key, value);
                }
            });
        }

        if !scheme.attributes.is_empty() {
            xml.parent("attributes", &[], |xml| {
                for attribute in &scheme.attributes {
                    push_attribute(xml, attribute);
                }
            });
        }
    });
    xml.text
}
