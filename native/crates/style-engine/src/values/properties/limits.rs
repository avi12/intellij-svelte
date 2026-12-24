//! The elements a supported property cannot paint on, and why.

const INPUTS: &[&str] = &[
    "text-field",
    "password-field",
    "number-field",
    "text-area",
    "search-field",
];
const ONE_LINE_INPUTS: &[&str] = &[
    "text-field",
    "password-field",
    "number-field",
    "search-field",
];
const ITEM_VIEWS: &[&str] = &["list", "tree", "table", "combo-box", "tabs", "html-pane"];
const NO_LAYER: &[&str] = &["tab", "popup", "tooltip", "dialog"];
const NATIVE_SURFACES: &[&str] = &["web-view"];

const OWN_FILL: &[&str] = &[
    "text-field",
    "password-field",
    "number-field",
    "text-area",
    "search-field",
    "list",
    "tree",
    "table",
    "combo-box",
    "tabs",
    "tab",
    "html-pane",
    "web-view",
    "popup",
    "tooltip",
    "dialog",
    "progress-bar",
];

/// What is done to the picture of an element, which the panel around it draws.
const PICTURED: &[&str] = &[
    "transform",
    "translate",
    "rotate",
    "scale",
    "transform-style",
    "perspective",
    "backface-visibility",
    "filter",
    "backdrop-filter",
    "mix-blend-mode",
    "isolation",
    "clip",
    "clip-path",
    "mask",
    "mask-image",
    "mask-border",
    "mask-border-source",
];

/// The elements with nothing of the app's inside them.
const LEAVES: &[&str] = &[
    "label",
    "link",
    "check-box",
    "switch",
    "radio",
    "slider",
    "progress-bar",
    "separator",
    "svg-image",
    "combo-box",
    "text-field",
    "password-field",
    "number-field",
    "search-field",
];

type Limit = (
    &'static [&'static str],
    &'static [&'static str],
    &'static str,
);

/// The properties, the tags and the reason. A property may be named with the one value it cannot take, as
/// `user-select: text`.
const LIMITS: &[Limit] = &[
    (
        &[
            "overflow: auto",
            "overflow: scroll",
            "overflow-x: auto",
            "overflow-x: scroll",
            "overflow-y: auto",
            "overflow-y: scroll",
        ],
        LEAVES,
        "it shows all it has: put it in a panel and give that the overflow",
    ),
    (
        &[
            "contain: size",
            "contain: inline-size",
            "contain: strict",
            "content-visibility: hidden",
        ],
        LEAVES,
        "only a panel has a content to leave out: write it on the panel around it",
    ),
    (
        PICTURED,
        NO_LAYER,
        "it is not painted inside a panel that could draw the effect: style an element inside it",
    ),
    (
        PICTURED,
        NATIVE_SURFACES,
        "the browser draws in a native surface of its own: style it in the page's CSS",
    ),
    (
        &["background", "background-image", "background-clip", "background-blend-mode"],
        OWN_FILL,
        "it fills its own background: put the picture on a panel around it",
    ),
    (
        &["opacity", "box-shadow", "outline", "outline-width", "outline-style", "outline-color", "outline-offset"],
        NO_LAYER,
        "it is not painted inside a panel that could draw the effect: style an element inside it",
    ),
    (
        &["opacity"],
        NATIVE_SURFACES,
        "the browser draws in a native surface of its own: set opacity in the page's CSS",
    ),
    (
        &["text-transform", "word-spacing", "text-emphasis", "text-emphasis-style", "-webkit-text-stroke", "-webkit-text-stroke-width", "-webkit-text-fill-color"],
        INPUTS,
        "an input shows its value itself, so changing the shown text would change the value",
    ),
    (
        &["text-transform", "word-spacing", "text-emphasis", "text-emphasis-style", "-webkit-text-stroke", "-webkit-text-stroke-width", "-webkit-text-fill-color", "text-align", "text-align-last", "text-overflow", "line-clamp", "-webkit-line-clamp", "vertical-align", "baseline-shift", "text-box", "text-box-trim", "initial-letter", "white-space-trim"],
        ITEM_VIEWS,
        "it draws its text itself: style the elements in its cells, or write the text as it should read",
    ),
    (
        &["text-overflow", "line-clamp", "-webkit-line-clamp", "vertical-align", "baseline-shift", "text-box", "text-box-trim", "initial-letter", "white-space-trim"],
        INPUTS,
        "an input scrolls to show all of its value and lays the lines out itself: use a label",
    ),
    (
        &["text-decoration-style", "text-decoration-color", "text-decoration-thickness", "text-decoration-inset", "text-decoration-skip-ink", "text-underline-offset", "text-underline-position", "text-decoration-line: overline"],
        INPUTS,
        "an input is drawn by Swing, which has one straight underline and one line through: use a label",
    ),
    (
        &["text-emphasis-color", "text-emphasis-position", "-webkit-text-stroke-color", "paint-order", "text-align-last", "text-justify", "text-wrap-style", "text-wrap: balance", "text-wrap: pretty", "text-wrap: stable", "hyphens", "hyphenate-character", "hyphenate-limit-chars", "hyphenate-limit-lines", "hanging-punctuation", "text-autospace", "text-spacing-trim", "text-fit", "text-box-edge", "text-orientation", "text-combine-upright", "glyph-orientation-vertical", "writing-mode"],
        INPUTS,
        "an input lays its own value out, in horizontal lines of whole letters: use a label for text that is only read",
    ),
    (
        &["text-emphasis-color", "text-emphasis-position", "-webkit-text-stroke-color", "paint-order", "text-justify", "text-wrap", "text-wrap-mode", "text-wrap-style", "white-space", "white-space-collapse", "overflow-wrap", "word-wrap", "word-break", "line-break", "hyphens", "hyphenate-character", "hyphenate-limit-chars", "hyphenate-limit-lines", "hanging-punctuation", "text-autospace", "text-spacing-trim", "text-fit", "text-box-edge", "text-orientation", "text-combine-upright", "glyph-orientation-vertical", "tab-size"],
        ITEM_VIEWS,
        "it draws its text itself, a line for each row: style the elements in its cells",
    ),
    (
        &["white-space", "white-space-collapse", "text-wrap", "text-wrap-mode", "overflow-wrap", "word-wrap", "word-break", "line-break", "tab-size"],
        ONE_LINE_INPUTS,
        "it holds one line and scrolls along it: use a <text-area> for a value of several lines",
    ),
    (
        &["text-align"],
        &["text-area"],
        "Swing's text area starts every line at the same side: use a label for text that is only read",
    ),
    (
        &["text-shadow"],
        INPUTS,
        "an input paints its text and its background in one pass, so nothing can go between them",
    ),
    (
        &["text-shadow"],
        &["button", "switch", "list", "tree", "table", "combo-box", "tabs", "html-pane"],
        "its native painting covers a shadow drawn behind the text: use a label",
    ),
    (
        &["text-indent"],
        &["text-area", "list", "tree", "table", "combo-box", "tabs", "html-pane"],
        "Swing cannot indent only the first line here: use padding",
    ),
    (
        &["line-height"],
        &["list", "tree", "table", "combo-box", "tabs", "html-pane"],
        "it sizes its own rows: set the height of the elements in its cells",
    ),
    (
        &["appearance: none", "appearance: base-select"],
        &["slider", "switch", "list", "tree", "table", "tabs"],
        "the IDE draws it whole, and it has no parts for a stylesheet to draw in its place: color it with accent-color and background-color",
    ),
    (
        &["user-select: text", "user-select: all"],
        &["list", "tree", "table", "combo-box", "tabs", "button", "check-box", "radio", "switch"],
        "a click on its text chooses or presses it, so the text cannot be selected: put it in a label",
    ),
    (
        &["user-select: none"],
        INPUTS,
        "what the user types can always be selected, as on the web",
    ),
    (
        &["pointer-events", "interactivity"],
        NATIVE_SURFACES,
        "the browser takes its events in a native surface of its own: set it in the page's CSS",
    ),
    (
        &["window-drag: move"],
        NO_LAYER,
        "it is not a component the pointer can press: set it on an element inside it",
    ),
];

/// Why a property cannot paint on an element, `None` when it can.
pub(crate) fn limit_of(property: &str, tag: &str) -> Option<&'static str> {
    LIMITS
        .iter()
        .find(|(properties, tags, _)| properties.contains(&property) && tags.contains(&tag))
        .map(|(_, _, reason)| *reason)
}
