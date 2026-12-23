//! What the form pseudo-classes ask: read from the attributes of the component they are asked of.

use serde_json::Value;

use crate::javascript::js_string;
use crate::selectors::matching::Subject;
use crate::selectors::pseudo::{
    SimplePseudo, DEFAULT_ATTRIBUTE, ENABLED_ATTRIBUTE, ERROR_ATTRIBUTE, INDETERMINATE_ATTRIBUTE,
    LEAST_ATTRIBUTE, MOST_ATTRIBUTE, OPEN_ATTRIBUTE, PLACEHOLDER_ATTRIBUTE, READ_ONLY_ATTRIBUTE,
    REQUIRED_ATTRIBUTE, SELECTED_ATTRIBUTE, SELECTED_INDEX_ATTRIBUTE, STEP_ATTRIBUTE,
    VALUE_ATTRIBUTE,
};

const LINK: &str = "link";
const RADIO: &str = "radio";
const DIALOG: &str = "dialog";
const POPUP: &str = "popup";
const COMBO_BOX: &str = "combo-box";
const CHECKABLE: &[&str] = &["check-box", "switch"];
/// The components that open and close.
pub(crate) const OPENABLE: &[&str] = &[DIALOG, POPUP, "reveal"];
/// The components whose text the user types.
pub(crate) const TYPED: &[&str] = &[
    "text-field",
    "password-field",
    "number-field",
    "text-area",
    "search-field",
];
/// The components with a number between limits.
pub(crate) const RANGED: &[&str] = &["number-field", "slider"];
/// The components a user gives a value to.
pub(crate) const CONTROLS: &[&str] = &[
    "text-field",
    "password-field",
    "number-field",
    "text-area",
    "search-field",
    "slider",
    "check-box",
    "switch",
    RADIO,
    COMBO_BOX,
];
/// [`CONTROLS`], and a dialog, the form of an IDE.
pub(crate) const VALIDATED: &[&str] = &[
    "text-field",
    "password-field",
    "number-field",
    "text-area",
    "search-field",
    "slider",
    "check-box",
    "switch",
    RADIO,
    COMBO_BOX,
    DIALOG,
];
// A step is met when the value is this close to it, as a share of the step.
const STEP_TOLERANCE: f64 = 1e-6;

fn is_flag(subject: Subject<'_>, name: &str, is_wanted: bool) -> bool {
    subject.node.attributes.get(name) == Some(&Value::Bool(is_wanted))
}

fn is_one_of(subject: Subject<'_>, tags: &[&str]) -> bool {
    tags.contains(&&*subject.node.tag)
}

fn number(subject: Subject<'_>, name: &str) -> Option<f64> {
    subject.node.attributes.get(name).and_then(Value::as_f64)
}

fn has_text(subject: Subject<'_>, name: &str) -> bool {
    subject
        .node
        .attributes
        .get(name)
        .and_then(js_string)
        .is_some_and(|text| !text.is_empty())
}

fn is_disabled(subject: Subject<'_>) -> bool {
    is_flag(subject, ENABLED_ATTRIBUTE, false)
}

fn is_editable(subject: Subject<'_>) -> bool {
    is_one_of(subject, TYPED)
        && !is_disabled(subject)
        && !is_flag(subject, READ_ONLY_ATTRIBUTE, true)
}

fn is_control(subject: Subject<'_>) -> bool {
    is_one_of(subject, CONTROLS)
}

// Whether the value is between `min` and `max`, `None` for a component that has no limits.
fn range_answer(subject: Subject<'_>) -> Option<bool> {
    let (least, most) = (
        number(subject, LEAST_ATTRIBUTE),
        number(subject, MOST_ATTRIBUTE),
    );
    let is_limited = is_one_of(subject, RANGED) && (least.is_some() || most.is_some());
    if !is_limited {
        return None;
    }

    let value = number(subject, VALUE_ATTRIBUTE).unwrap_or(0.0);
    let is_above = least.is_none_or(|least| value >= least);
    let is_below = most.is_none_or(|most| value <= most);
    Some(is_above && is_below)
}

fn is_on_step(subject: Subject<'_>) -> bool {
    let step = number(subject, STEP_ATTRIBUTE).filter(|step| *step > 0.0);
    let is_number = is_one_of(subject, RANGED);
    let (Some(step), true) = (step, is_number) else {
        return true;
    };

    let from = number(subject, LEAST_ATTRIBUTE).unwrap_or(0.0);
    let steps = (number(subject, VALUE_ATTRIBUTE).unwrap_or(0.0) - from) / step;
    (steps - steps.round()).abs() < STEP_TOLERANCE
}

fn is_missing(subject: Subject<'_>) -> bool {
    if !is_flag(subject, REQUIRED_ATTRIBUTE, true) {
        return false;
    }

    if is_one_of(subject, CHECKABLE) {
        return !is_flag(subject, SELECTED_ATTRIBUTE, true);
    }

    if is_one_of(subject, &[COMBO_BOX]) {
        return number(subject, SELECTED_INDEX_ATTRIBUTE).is_none_or(|index| index < 0.0);
    }

    is_one_of(subject, TYPED) && !has_text(subject, VALUE_ATTRIBUTE)
}

// Whether a control's value is one it allows; `None` for what has no value, or cannot be changed.
fn control_answer(subject: Subject<'_>) -> Option<bool> {
    let is_barred = is_disabled(subject) || is_flag(subject, READ_ONLY_ATTRIBUTE, true);
    let is_asked = is_control(subject) && !is_barred;
    is_asked.then(|| {
        range_answer(subject) != Some(false) && is_on_step(subject) && !is_missing(subject)
    })
}

// A dialog is the form of an IDE: it is valid with no `error` and no invalid control inside.
fn form_answer(subject: Subject<'_>) -> Option<bool> {
    if !is_one_of(subject, &[DIALOG]) {
        return None;
    }

    let is_refused = has_text(subject, ERROR_ATTRIBUTE);
    let has_invalid = subject
        .descendants()
        .any(|inner| control_answer(inner) == Some(false));
    Some(!is_refused && !has_invalid)
}

fn validity(subject: Subject<'_>) -> Option<bool> {
    form_answer(subject).or_else(|| control_answer(subject))
}

// Radio buttons under one parent are one choice; none of them selected is no answer yet.
fn is_unanswered_radio(subject: Subject<'_>) -> bool {
    is_one_of(subject, &[RADIO])
        && !is_flag(subject, SELECTED_ATTRIBUTE, true)
        && !subject.siblings().any(|sibling| {
            is_one_of(sibling, &[RADIO]) && is_flag(sibling, SELECTED_ATTRIBUTE, true)
        })
}

fn is_open(subject: Subject<'_>, tags: &[&str]) -> bool {
    is_one_of(subject, tags) && is_flag(subject, OPEN_ATTRIBUTE, true)
}

/// Whether a component matches a pseudo-class about its kind, its value or its state; `None` for a
/// pseudo-class about anything else.
pub(super) fn answer(pseudo: SimplePseudo, subject: Subject<'_>) -> Option<bool> {
    Some(match pseudo {
        SimplePseudo::Defined => true,
        SimplePseudo::Never => false,
        SimplePseudo::Link => is_one_of(subject, &[LINK]),
        SimplePseudo::Disabled => is_disabled(subject),
        SimplePseudo::Enabled => !is_disabled(subject),
        SimplePseudo::Default => is_flag(subject, DEFAULT_ATTRIBUTE, true),
        SimplePseudo::Indeterminate => {
            is_flag(subject, INDETERMINATE_ATTRIBUTE, true) || is_unanswered_radio(subject)
        }
        SimplePseudo::ReadWrite => is_editable(subject),
        SimplePseudo::ReadOnly => !is_editable(subject),
        SimplePseudo::PlaceholderShown => {
            is_one_of(subject, TYPED)
                && has_text(subject, PLACEHOLDER_ATTRIBUTE)
                && !has_text(subject, VALUE_ATTRIBUTE)
        }
        SimplePseudo::Required => is_control(subject) && is_flag(subject, REQUIRED_ATTRIBUTE, true),
        SimplePseudo::Optional => {
            is_control(subject) && !is_flag(subject, REQUIRED_ATTRIBUTE, true)
        }
        SimplePseudo::Valid => validity(subject) == Some(true),
        SimplePseudo::Invalid => validity(subject) == Some(false),
        SimplePseudo::UserValid => {
            subject.node.is_user_changed && control_answer(subject) == Some(true)
        }
        SimplePseudo::UserInvalid => {
            subject.node.is_user_changed && control_answer(subject) == Some(false)
        }
        SimplePseudo::InRange => range_answer(subject) == Some(true),
        SimplePseudo::OutOfRange => range_answer(subject) == Some(false),
        SimplePseudo::Open => is_open(subject, OPENABLE),
        SimplePseudo::Modal => is_open(subject, &[DIALOG]),
        SimplePseudo::PopoverOpen => is_open(subject, &[POPUP]),
        _ => return None,
    })
}
