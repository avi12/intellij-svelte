//! The elements a supported property cannot paint on, and why.

const INPUTS: &[&str] = &[
    "text-field",
    "password-field",
    "number-field",
    "text-area",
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
/// `overflow: auto`.
const LIMITS: [Limit; 18] = [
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
        &["text-transform", "word-spacing"],
        INPUTS,
        "an input shows its value itself, so changing the shown text would change the value",
    ),
    (
        &["text-transform", "word-spacing"],
        ITEM_VIEWS,
        "it draws its text itself: style the elements in its cells, or write the text as it should read",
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
