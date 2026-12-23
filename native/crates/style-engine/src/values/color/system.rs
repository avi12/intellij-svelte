//! The colors that depend on the theme or on the element: the system colors, which are the IDE's
//! own, and `currentcolor`.

use std::collections::HashMap;

const CURRENT: &str = "currentcolor";
const TEXT: &str = "canvastext";

/// The components whose text the theme paints in a color of its own.
const TEXTS: [(&str, &[&str]); 3] = [
    ("linktext", &["link"]),
    ("buttontext", &["button"]),
    (
        "fieldtext",
        &[
            "text-field",
            "password-field",
            "number-field",
            "text-area",
            "search-field",
        ],
    ),
];

/// The system color of the text of a component no rule colors.
pub(crate) fn text_of(tag: &str) -> &'static str {
    TEXTS
        .iter()
        .find(|(_, tags)| tags.contains(&tag))
        .map_or(TEXT, |(name, _)| *name)
}

struct SystemColor {
    name: &'static str,
    light: &'static str,
    dark: &'static str,
}

const fn system(name: &'static str, light: &'static str, dark: &'static str) -> SystemColor {
    SystemColor { name, light, dark }
}

/// The system colors, with what they are in the IDE's light and dark themes until the host says
/// what they are in the one it shows.
const COLORS: [SystemColor; 19] = [
    system("accentcolor", "#3574f0", "#3574f0"),
    system("accentcolortext", "#ffffff", "#ffffff"),
    system("activetext", "#315fbd", "#6b9bfa"),
    system("buttonborder", "#c9ccd6", "#4e5157"),
    system("buttonface", "#ffffff", "#2b2d30"),
    system("buttontext", "#000000", "#dfe1e5"),
    system("canvas", "#f7f8fa", "#2b2d30"),
    system("canvastext", "#000000", "#dfe1e5"),
    system("field", "#ffffff", "#2b2d30"),
    system("fieldtext", "#000000", "#dfe1e5"),
    system("graytext", "#a8adbd", "#5a5d63"),
    system("highlight", "#a6d2ff", "#214283"),
    system("highlighttext", "#000000", "#dfe1e5"),
    system("linktext", "#315fbd", "#6b9bfa"),
    system("mark", "#ffe285", "#8f743d"),
    system("marktext", "#000000", "#dfe1e5"),
    system("selecteditem", "#d4e2ff", "#2e436e"),
    system("selecteditemtext", "#000000", "#dfe1e5"),
    system("visitedtext", "#315fbd", "#6b9bfa"),
];

/// The names CSS keeps for old pages, and the color each one is.
const DEPRECATED: [(&str, &str); 23] = [
    ("activeborder", "buttonborder"),
    ("activecaption", "canvas"),
    ("appworkspace", "canvas"),
    ("background", "canvas"),
    ("buttonhighlight", "buttonface"),
    ("buttonshadow", "buttonface"),
    ("captiontext", "canvastext"),
    ("inactiveborder", "buttonborder"),
    ("inactivecaption", "canvas"),
    ("inactivecaptiontext", "graytext"),
    ("infobackground", "canvas"),
    ("infotext", "canvastext"),
    ("menu", "canvas"),
    ("menutext", "canvastext"),
    ("scrollbar", "canvas"),
    ("threeddarkshadow", "buttonborder"),
    ("threedface", "buttonface"),
    ("threedhighlight", "buttonborder"),
    ("threedlightshadow", "buttonborder"),
    ("threedshadow", "buttonborder"),
    ("window", "canvas"),
    ("windowframe", "buttonborder"),
    ("windowtext", "canvastext"),
];

/// What the name of a property that takes a color has in it. A property that takes names an author
/// chose (`animation: highlight 1s`) is not among them.
const COLORED: [&str; 16] = [
    "color",
    "background",
    "border",
    "outline",
    "shadow",
    "decoration",
    "emphasis",
    "filter",
    "fill",
    "stroke",
    "image",
    "mask",
    "rule",
    "caret",
    "content",
    "cursor",
];

/// Whether a value of the property may name a color.
pub(crate) fn takes_color(property: &str) -> bool {
    COLORED.iter().any(|part| property.contains(part))
}

/// What the system colors are in the IDE's theme, as the host reports them.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct SystemColors(HashMap<String, String>);

impl SystemColors {
    /// Takes the host's report: `#rrggbb` by name, in lower case.
    pub fn new(reported: HashMap<String, String>) -> Self {
        Self(reported)
    }

    /// A system color by its name in lower case: the host's, or what it is in a theme of that kind.
    pub(crate) fn color(&self, name: &str, is_dark: bool) -> Option<&str> {
        let name = DEPRECATED
            .iter()
            .find(|(old, _)| *old == name)
            .map_or(name, |(_, name)| *name);
        let found = COLORS.iter().find(|color| color.name == name)?;
        let own = if is_dark { found.dark } else { found.light };
        Some(self.0.get(name).map_or(own, String::as_str))
    }
}

/// The colors a value may name that are not the same everywhere.
#[derive(Debug, Clone, Copy)]
pub struct Palette<'a> {
    /// The element's text color, `None` when no rule sets it.
    pub current: Option<&'a str>,
    /// The system color its text has then.
    pub text: &'a str,
    /// The IDE's own colors.
    pub system: &'a SystemColors,
}

impl Palette<'_> {
    pub(crate) fn color(&self, name: &str, is_dark: bool) -> Option<&str> {
        let name = name.to_ascii_lowercase();
        let is_current = name == CURRENT;
        if is_current {
            return self
                .current
                .or_else(|| self.system.color(self.text, is_dark));
        }

        self.system.color(&name, is_dark)
    }
}
