//! Transitions and animations.

use crate::values::keys::engine;
use crate::values::keys::wire;
use crate::values::motion::animation::animation;
use crate::values::motion::animation::animation_composition;
use crate::values::motion::animation::animation_delay;
use crate::values::motion::animation::animation_direction;
use crate::values::motion::animation::animation_duration;
use crate::values::motion::animation::animation_easing;
use crate::values::motion::animation::animation_fill;
use crate::values::motion::animation::animation_iterations;
use crate::values::motion::animation::animation_name;
use crate::values::motion::animation::animation_play_state;
use crate::values::motion::path::offset;
use crate::values::motion::path::offset_anchor;
use crate::values::motion::path::offset_distance;
use crate::values::motion::path::offset_path;
use crate::values::motion::path::offset_position;
use crate::values::motion::path::offset_rotate;
use crate::values::motion::scroll::animation_range;
use crate::values::motion::scroll::animation_range_end;
use crate::values::motion::scroll::animation_range_start;
use crate::values::motion::scroll::animation_timeline;
use crate::values::motion::scroll::scroll_timeline;
use crate::values::motion::scroll::scroll_timeline_axis;
use crate::values::motion::scroll::scroll_timeline_name;
use crate::values::motion::scroll::timeline_scope;
use crate::values::motion::scroll::view_timeline;
use crate::values::motion::scroll::view_timeline_axis;
use crate::values::motion::scroll::view_timeline_inset;
use crate::values::motion::scroll::view_timeline_name;
use crate::values::motion::transition::transition;
use crate::values::motion::transition::transition_behavior;
use crate::values::motion::transition::transition_delay;
use crate::values::motion::transition::transition_duration;
use crate::values::motion::transition::transition_easing;
use crate::values::motion::transition::transition_property;
use crate::values::motion::transition::will_change;
use crate::values::motion::trigger::activation_end;
use crate::values::motion::trigger::activation_range;
use crate::values::motion::trigger::activation_start;
use crate::values::motion::trigger::active_end;
use crate::values::motion::trigger::active_range;
use crate::values::motion::trigger::active_start;
use crate::values::motion::trigger::animation_trigger;
use crate::values::motion::trigger::timeline_trigger;
use crate::values::motion::trigger::trigger_name;
use crate::values::motion::trigger::trigger_scope;
use crate::values::motion::trigger::trigger_source;
use crate::values::properties::inherited;
use crate::values::properties::plain;
use crate::values::properties::table::DocRow;
use crate::values::properties::table::ImpossibleRow;
use crate::values::properties::Property;
use crate::values::properties::Translator;

use crate::values::properties::Translator::Function;

const TRANSITION_KEYS: &[&str] = &[
    engine::TRANSITION_PROPERTY,
    engine::TRANSITION_DURATION,
    engine::TRANSITION_EASING,
    engine::TRANSITION_DELAY,
    engine::TRANSITION_BEHAVIOR,
];

const ANIMATION_KEYS: &[&str] = &[
    engine::ANIMATION_NAME,
    wire::ANIMATION_DURATION,
    wire::ANIMATION_DELAY,
    wire::ANIMATION_EASING,
    wire::ANIMATION_ITERATIONS,
    wire::ANIMATION_DIRECTION,
    wire::ANIMATION_FILL,
    wire::ANIMATION_PLAY_STATE,
];

const TIMELINE_TRIGGER_KEYS: &[&str] = &[
    wire::TIMELINE_TRIGGER_NAME,
    wire::TIMELINE_TRIGGER_SOURCE,
    wire::TIMELINE_TRIGGER_ACTIVATION_RANGE_START,
    wire::TIMELINE_TRIGGER_ACTIVATION_RANGE_END,
    wire::TIMELINE_TRIGGER_ACTIVE_RANGE_START,
    wire::TIMELINE_TRIGGER_ACTIVE_RANGE_END,
];

const INTERPOLATE_SIZES: &[&str] = &["numeric-only", "allow-keywords"];

pub(super) const ROWS: &[(&str, Property)] = &[
    ("transition", plain(TRANSITION_KEYS, Function(transition))),
    (
        "transition-property",
        plain(
            &[engine::TRANSITION_PROPERTY],
            Function(transition_property),
        ),
    ),
    (
        "transition-duration",
        plain(
            &[engine::TRANSITION_DURATION],
            Function(transition_duration),
        ),
    ),
    (
        "transition-timing-function",
        plain(&[engine::TRANSITION_EASING], Function(transition_easing)),
    ),
    (
        "transition-delay",
        plain(&[engine::TRANSITION_DELAY], Function(transition_delay)),
    ),
    (
        "transition-behavior",
        plain(
            &[engine::TRANSITION_BEHAVIOR],
            Function(transition_behavior),
        ),
    ),
    (
        "interpolate-size",
        inherited(
            &[wire::INTERPOLATE_SIZE],
            Translator::Keyword(INTERPOLATE_SIZES, wire::INTERPOLATE_SIZE),
        ),
    ),
    ("animation", plain(ANIMATION_KEYS, Function(animation))),
    (
        "animation-name",
        plain(&[engine::ANIMATION_NAME], Function(animation_name)),
    ),
    (
        "animation-duration",
        plain(&[wire::ANIMATION_DURATION], Function(animation_duration)),
    ),
    (
        "animation-delay",
        plain(&[wire::ANIMATION_DELAY], Function(animation_delay)),
    ),
    (
        "animation-timing-function",
        plain(&[wire::ANIMATION_EASING], Function(animation_easing)),
    ),
    (
        "animation-iteration-count",
        plain(
            &[wire::ANIMATION_ITERATIONS],
            Function(animation_iterations),
        ),
    ),
    (
        "animation-direction",
        plain(&[wire::ANIMATION_DIRECTION], Function(animation_direction)),
    ),
    (
        "animation-fill-mode",
        plain(&[wire::ANIMATION_FILL], Function(animation_fill)),
    ),
    (
        "animation-play-state",
        plain(
            &[wire::ANIMATION_PLAY_STATE],
            Function(animation_play_state),
        ),
    ),
    (
        "animation-composition",
        plain(
            &[wire::ANIMATION_COMPOSITION],
            Function(animation_composition),
        ),
    ),
    (
        "animation-range",
        plain(
            &[wire::ANIMATION_RANGE_START, wire::ANIMATION_RANGE_END],
            Function(animation_range),
        ),
    ),
    (
        "scroll-timeline",
        plain(
            &[wire::SCROLL_TIMELINE_NAME, wire::SCROLL_TIMELINE_AXIS],
            Function(scroll_timeline),
        ),
    ),
    (
        "view-timeline",
        plain(
            &[
                wire::VIEW_TIMELINE_NAME,
                wire::VIEW_TIMELINE_AXIS,
                wire::VIEW_TIMELINE_INSET,
            ],
            Function(view_timeline),
        ),
    ),
    (
        "timeline-trigger",
        plain(TIMELINE_TRIGGER_KEYS, Function(timeline_trigger)),
    ),
    (
        "timeline-trigger-activation-range",
        plain(
            &[
                wire::TIMELINE_TRIGGER_ACTIVATION_RANGE_START,
                wire::TIMELINE_TRIGGER_ACTIVATION_RANGE_END,
            ],
            Function(activation_range),
        ),
    ),
    (
        "timeline-trigger-active-range",
        plain(
            &[
                wire::TIMELINE_TRIGGER_ACTIVE_RANGE_START,
                wire::TIMELINE_TRIGGER_ACTIVE_RANGE_END,
            ],
            Function(active_range),
        ),
    ),
    (
        "animation-timeline",
        plain(&[wire::ANIMATION_TIMELINE], Function(animation_timeline)),
    ),
    (
        "animation-range-start",
        plain(
            &[wire::ANIMATION_RANGE_START],
            Function(animation_range_start),
        ),
    ),
    (
        "animation-range-end",
        plain(&[wire::ANIMATION_RANGE_END], Function(animation_range_end)),
    ),
    (
        "scroll-timeline-name",
        plain(
            &[wire::SCROLL_TIMELINE_NAME],
            Function(scroll_timeline_name),
        ),
    ),
    (
        "scroll-timeline-axis",
        plain(
            &[wire::SCROLL_TIMELINE_AXIS],
            Function(scroll_timeline_axis),
        ),
    ),
    (
        "view-timeline-name",
        plain(&[wire::VIEW_TIMELINE_NAME], Function(view_timeline_name)),
    ),
    (
        "view-timeline-axis",
        plain(&[wire::VIEW_TIMELINE_AXIS], Function(view_timeline_axis)),
    ),
    (
        "view-timeline-inset",
        plain(&[wire::VIEW_TIMELINE_INSET], Function(view_timeline_inset)),
    ),
    (
        "timeline-scope",
        plain(&[wire::TIMELINE_SCOPE], Function(timeline_scope)),
    ),
    (
        "animation-trigger",
        plain(&[wire::ANIMATION_TRIGGER], Function(animation_trigger)),
    ),
    (
        "timeline-trigger-name",
        plain(&[wire::TIMELINE_TRIGGER_NAME], Function(trigger_name)),
    ),
    (
        "timeline-trigger-source",
        plain(&[wire::TIMELINE_TRIGGER_SOURCE], Function(trigger_source)),
    ),
    (
        "timeline-trigger-activation-range-start",
        plain(
            &[wire::TIMELINE_TRIGGER_ACTIVATION_RANGE_START],
            Function(activation_start),
        ),
    ),
    (
        "timeline-trigger-activation-range-end",
        plain(
            &[wire::TIMELINE_TRIGGER_ACTIVATION_RANGE_END],
            Function(activation_end),
        ),
    ),
    (
        "timeline-trigger-active-range-start",
        plain(
            &[wire::TIMELINE_TRIGGER_ACTIVE_RANGE_START],
            Function(active_start),
        ),
    ),
    (
        "timeline-trigger-active-range-end",
        plain(
            &[wire::TIMELINE_TRIGGER_ACTIVE_RANGE_END],
            Function(active_end),
        ),
    ),
    (
        "trigger-scope",
        plain(&[wire::TRIGGER_SCOPE], Function(trigger_scope)),
    ),
    ("will-change", plain(&[], Function(will_change))),
    (
        "offset",
        plain(
            &[
                wire::OFFSET_POSITION,
                wire::OFFSET_PATH,
                wire::OFFSET_DISTANCE,
                wire::OFFSET_ROTATE,
                wire::OFFSET_ANCHOR,
            ],
            Function(offset),
        ),
    ),
    (
        "offset-path",
        plain(&[wire::OFFSET_PATH], Function(offset_path)),
    ),
    (
        "offset-distance",
        plain(&[wire::OFFSET_DISTANCE], Function(offset_distance)),
    ),
    (
        "offset-rotate",
        plain(&[wire::OFFSET_ROTATE], Function(offset_rotate)),
    ),
    (
        "offset-anchor",
        plain(&[wire::OFFSET_ANCHOR], Function(offset_anchor)),
    ),
    (
        "offset-position",
        plain(&[wire::OFFSET_POSITION], Function(offset_position)),
    ),
];

pub(super) const DOCS: &[DocRow] = &[
    (&["transition"], "<property> <time> [easing] [delay] [allow-discrete], ..., none", "moves a change of any property over the time, run by the host: numbers, lengths, colors, lists and transforms are blended, and what cannot be blended changes at once (with `allow-discrete`, half way, and `display` as the web does); a change back takes only the time it was under way; a reveal opens and closes by its height"),
    (&["transition-property"], "property names, custom properties, all, none", "what the transition moves; a custom property moves with an `@property` that says its type"),
    (&["transition-duration"], "times", "how long each takes"),
    (&["transition-timing-function"], "easings: a keyword, cubic-bezier(), steps(), linear()", "the curve each follows"),
    (&["transition-delay"], "times", "how long each waits; a negative one starts part way through"),
    (&["transition-behavior"], "normal, allow-discrete", "whether what cannot be blended waits for its transition too"),
    (&["interpolate-size"], "numeric-only, allow-keywords", "whether a size moves to and from `auto`; inherited, so set it on the root"),
    (&["animation"], "<name> <time> [easing] [delay] [count] [direction] [fill] [play state], ..., none", "runs the `@keyframes` rule of each name, run by the host; a later one of a list wins"),
    (&["animation-name"], "`@keyframes` names, none", "the names of the animations"),
    (&["animation-duration"], "times, auto", "how long one run of each takes"),
    (&["animation-delay"], "times", "how long each waits; a negative one starts part way through"),
    (&["animation-timing-function"], "easings: a keyword, cubic-bezier(), steps(), linear()", "the curve between two keyframes; a keyframe may set its own"),
    (&["animation-iteration-count"], "numbers, infinite", "how many times each runs"),
    (&["animation-direction"], "normal, reverse, alternate, alternate-reverse", "which way each run goes"),
    (&["animation-fill-mode"], "none, forwards, backwards, both", "whether the first and the last keyframe hold outside the run"),
    (&["animation-play-state"], "running, paused", "stops each where it is, and goes on from there"),
    (&["animation-composition"], "replace, add, accumulate", "whether a keyframe's value replaces the style's own or is added to it"),
    (&["animation-timeline"], "auto, none, a `--name`, scroll([nearest, root, self] [axis]), view([axis] [inset])", "drives each animation by how far a scroll pane (or a list or a text area that scrolls) is scrolled, or by how far the element is through the visible part of one, in place of time"),
    (&["animation-range"], "[normal, length, percentage, or cover, contain, entry, exit, entry-crossing, exit-crossing, scroll with one] twice", "the part of the timeline each animation runs over"),
    (&["animation-range-start", "animation-range-end"], "normal, length, percentage, or a part of the timeline with one", "one end of the animation range"),
    (&["scroll-timeline"], "<--name> [axis], none", "names the scrolling of this element, for an `animation-timeline` in it"),
    (&["view-timeline"], "<--name> [axis] [inset], none", "names how far this element is through the visible part of its scroll pane, for an `animation-timeline` in it"),
    (&["scroll-timeline-name", "view-timeline-name", "timeline-trigger-name"], "`--name`s, none", "the name alone"),
    (&["scroll-timeline-axis", "view-timeline-axis"], "block, inline, x, y", "the axis alone"),
    (&["view-timeline-inset"], "auto, one or two lengths or percentages", "takes the ends of the visible part in by this much"),
    (&["timeline-scope", "trigger-scope"], "`--name`s, all, none", "lets every element in this one use a name that one of them gives"),
    (&["animation-trigger"], "<--name> <action> [action], ..., none", "holds each animation until its trigger turns on: play, play-once, play-forwards, play-backwards, pause, reset, replay, none, first for turning on and then for turning off"),
    (&["timeline-trigger"], "<--name> <timeline> [range] [/ range], ..., none", "a trigger that turns on while the timeline is in the first range, and off when it leaves the second"),
    (&["timeline-trigger-source"], "a timeline, as `animation-timeline` takes it", "the timeline the trigger watches"),
    (&["timeline-trigger-activation-range", "timeline-trigger-activation-range-start", "timeline-trigger-activation-range-end"], "as `animation-range` takes it", "where the trigger turns on"),
    (&["timeline-trigger-active-range", "timeline-trigger-active-range-start", "timeline-trigger-active-range-end"], "as `animation-range` takes it, auto", "where the trigger stays on"),
    (&["will-change"], "auto, scroll-position, contents, property names", "accepted, and does nothing: it is a hint, and the host has nothing to get ready before something moves"),
    (&["offset-path"], "none, path(), shape(), circle() and the other shapes, ray(), a box", "a way the element moves along, painted there as a transform is: its layout stays"),
    (&["offset-distance"], "length, percentage", "how far along the way the element is; animate it to move the element"),
    (&["offset-rotate"], "auto, reverse, an angle, auto or reverse with one", "turns the element with the way, or by a fixed angle"),
    (&["offset-anchor"], "auto, a position", "the point of the element that sits on the way, its transform origin for auto"),
    (&["offset-position"], "normal, auto, a position", "where a ray(), a circle() or an ellipse() with no place of its own starts"),
    (&["offset"], "[position] <path> [distance] [rotate] [/ anchor]", "all of the way in one"),
];

pub(super) const IMPOSSIBLE: &[ImpossibleRow] = &[(
    &[
        "view-transition-name",
        "view-transition-class",
        "view-transition-scope",
    ],
    "a view transition starts when a page calls document.startViewTransition(), and there is no document to photograph: animate the elements that come and stay with transition, @starting-style and interpolate-size",
)];
