//! Transitions and animations.

use crate::values::keys::engine;
use crate::values::keys::wire;
use crate::values::motion::animation;
use crate::values::motion::transition;
use crate::values::properties::plain;
use crate::values::properties::table::DocRow;
use crate::values::properties::table::ImpossibleRow;
use crate::values::properties::Property;
use crate::values::properties::Translator;
use crate::values::properties::ANIMATION_KEYS;

use crate::values::properties::Translator::Function;

pub(super) const ROWS: &[(&str, Property)] = &[
    (
        "transition",
        plain(&[wire::TRANSITIONS], Function(transition)),
    ),
    ("animation", plain(ANIMATION_KEYS, Function(animation))),
    ("animation-name", longhand!(engine::ANIMATION_NAME)),
    ("animation-duration", longhand!(wire::ANIMATION_DURATION)),
    ("animation-delay", longhand!(wire::ANIMATION_DELAY)),
    (
        "animation-timing-function",
        longhand!(wire::ANIMATION_EASING),
    ),
    (
        "animation-iteration-count",
        longhand!(wire::ANIMATION_ITERATIONS),
    ),
    ("animation-direction", longhand!(wire::ANIMATION_DIRECTION)),
    ("animation-fill-mode", longhand!(wire::ANIMATION_FILL)),
];

pub(super) const DOCS: &[DocRow] = &[
    (&["transition"], "<property> <time> [easing] [delay], ..., none", "moves a change of a size, margin, padding, color, font size, opacity, transform, filter or background over the time, run by the host; a reveal opens and closes by its height"),
    (&["animation"], "<name> <time> [easing] [delay] [count] [direction] [fill]", "runs the `@keyframes` rule of that name, run by the host"),
    (&["animation-name"], "a `@keyframes` name, none", "the name of the animation"),
    (&["animation-duration"], "time", "the duration of the animation"),
    (&["animation-delay"], "time", "the delay of the animation"),
    (&["animation-timing-function"], "easing", "the easing of the animation"),
    (&["animation-iteration-count"], "number, infinite", "the count of the animation"),
    (&["animation-direction"], "normal, reverse, alternate, alternate-reverse", "the direction of the animation"),
    (&["animation-fill-mode"], "none, forwards, backwards, both", "the fill of the animation"),
];

pub(super) const IMPOSSIBLE: &[ImpossibleRow] = &[];
