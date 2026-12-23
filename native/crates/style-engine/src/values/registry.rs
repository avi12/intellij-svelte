//! What the engine understands, as data: the properties, pseudo-classes and pseudo-elements an
//! editor offers and the README lists.

use serde::Serialize;

use crate::selectors::parts::PSEUDO_ELEMENTS;
use crate::selectors::SimplePseudo;
use crate::selectors::SIMPLE_PSEUDOS;
use crate::selectors::{CONTROLS, OPENABLE, RANGED, TYPED, VALIDATED};
use crate::values::properties::property_of;
use crate::values::properties::table::docs;

const CHECKABLE: &[&str] = &["check-box", "switch", "radio", "tab"];
const UNANSWERED: &[&str] = &["progress-bar", "radio"];

/// One supported property.
#[derive(Debug, Serialize)]
pub struct PropertyEntry {
    /// The CSS name.
    pub name: &'static str,
    /// What it takes.
    pub accepts: &'static str,
    /// What it does.
    pub effect: &'static str,
    /// The tags that read it; absent for every tag.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tags: Option<&'static [&'static str]>,
    /// The style keys it writes.
    pub keys: &'static [&'static str],
}

/// One pseudo-class a selector may name without arguments.
#[derive(Debug, Serialize)]
pub struct PseudoClassEntry {
    /// The name, without its colon.
    pub name: &'static str,
    /// What it means.
    pub description: &'static str,
    /// The tags it is about; absent for every tag.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tags: Option<&'static [&'static str]>,
}

/// One pseudo-element a selector may name.
#[derive(Debug, Serialize)]
pub struct PseudoElementEntry {
    /// The name, without its colons.
    pub name: &'static str,
    /// The part of the component it reaches.
    pub part: &'static str,
    /// The tags the part exists on.
    pub tags: &'static [&'static str],
    /// The style keys the host reads from the part.
    pub keys: &'static [&'static str],
}

/// Everything the engine understands.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Registry {
    /// Every supported property.
    pub properties: Vec<PropertyEntry>,
    /// Every simple pseudo-class.
    pub pseudo_classes: Vec<PseudoClassEntry>,
    /// Every pseudo-element.
    pub pseudo_elements: Vec<PseudoElementEntry>,
}

fn description_of(pseudo: SimplePseudo) -> &'static str {
    match pseudo {
        SimplePseudo::Root => "The root of the tool window or page",
        SimplePseudo::Scope => {
            "The root of the @scope around the rule, or the root of the tool window or page"
        }
        SimplePseudo::Defined => "Every component",
        SimplePseudo::Link => "A Link",
        SimplePseudo::Disabled => "A component that is not enabled",
        SimplePseudo::Enabled => "A component that is enabled",
        SimplePseudo::Hover => {
            "The pointer is over the component (the IDE reports it only when a rule asks)"
        }
        SimplePseudo::Active => {
            "The component is being pressed (the IDE reports it only when a rule asks)"
        }
        SimplePseudo::Focus => {
            "The component has the keyboard focus (the IDE reports it only when a rule asks)"
        }
        SimplePseudo::Checked => "A checked box, or the selected tab",
        SimplePseudo::Indeterminate => {
            "A progress bar for work of unknown length, or a radio button of a choice nobody has made"
        }
        SimplePseudo::Default => "The button Enter presses (isDefault)",
        SimplePseudo::ReadWrite => "A field whose text the user can change",
        SimplePseudo::ReadOnly => "Anything whose text the user cannot change",
        SimplePseudo::PlaceholderShown => "An empty field that shows its placeholder",
        SimplePseudo::Required => "A field that must be filled in (isRequired)",
        SimplePseudo::Optional => "A field that may stay empty",
        SimplePseudo::Valid => {
            "A field whose value is allowed, or a dialog with no error and no invalid field"
        }
        SimplePseudo::Invalid => {
            "A required field that is empty, a number out of range or off its step, or a dialog that has an error or an invalid field"
        }
        SimplePseudo::UserValid => "A valid field that the user has changed and left",
        SimplePseudo::UserInvalid => "An invalid field that the user has changed and left",
        SimplePseudo::InRange => "A number between its min and its max",
        SimplePseudo::OutOfRange => "A number under its min or over its max",
        SimplePseudo::Open => "A dialog, a popup or a reveal that is open",
        SimplePseudo::Modal => "An open dialog",
        SimplePseudo::PopoverOpen => "An open popup",
        SimplePseudo::Never => "Nothing",
        SimplePseudo::FocusVisible => {
            "The component has the keyboard focus, which an IDE always shows (the IDE reports it only when a rule asks)"
        }
        SimplePseudo::FocusWithin => {
            "The component or one inside it has the keyboard focus (the IDE reports it only when a rule asks)"
        }
        SimplePseudo::FirstChild => "The first element of its parent",
        SimplePseudo::LastChild => "The last element of its parent",
        SimplePseudo::OnlyChild => "The only element of its parent",
        SimplePseudo::FirstOfType => "The first element of its tag in its parent",
        SimplePseudo::LastOfType => "The last element of its tag in its parent",
        SimplePseudo::OnlyOfType => "The only element of its tag in its parent",
        SimplePseudo::Empty => "An element with no child and no text",
    }
}

fn tags_of(pseudo: SimplePseudo) -> Option<&'static [&'static str]> {
    match pseudo {
        SimplePseudo::Checked => Some(CHECKABLE),
        SimplePseudo::Indeterminate => Some(UNANSWERED),
        SimplePseudo::Link => Some(&["link"]),
        SimplePseudo::Default => Some(&["button"]),
        SimplePseudo::ReadWrite | SimplePseudo::PlaceholderShown => Some(TYPED),
        SimplePseudo::Required
        | SimplePseudo::Optional
        | SimplePseudo::UserValid
        | SimplePseudo::UserInvalid => Some(CONTROLS),
        SimplePseudo::Valid | SimplePseudo::Invalid => Some(VALIDATED),
        SimplePseudo::InRange | SimplePseudo::OutOfRange => Some(RANGED),
        SimplePseudo::Open => Some(OPENABLE),
        SimplePseudo::Modal => Some(&["dialog"]),
        SimplePseudo::PopoverOpen => Some(&["popup"]),
        _ => None,
    }
}

fn properties() -> Vec<PropertyEntry> {
    docs()
        .flat_map(|&(names, accepts, effect)| {
            names.iter().filter_map(move |&name| {
                property_of(name).map(|property| PropertyEntry {
                    name,
                    accepts,
                    effect,
                    tags: property.applies_to,
                    keys: property.keys,
                })
            })
        })
        .collect()
}

/// The registry, in the order the README's table lists the properties.
pub fn registry() -> Registry {
    let pseudo_classes = SIMPLE_PSEUDOS
        .iter()
        .map(|&(name, pseudo)| PseudoClassEntry {
            name,
            description: description_of(pseudo),
            tags: tags_of(pseudo),
        })
        .collect();
    let pseudo_elements = PSEUDO_ELEMENTS
        .iter()
        .map(|&(name, part)| PseudoElementEntry {
            name,
            part: part.name(),
            tags: part.tags(),
            keys: part.keys(),
        })
        .collect();
    Registry {
        properties: properties(),
        pseudo_classes,
        pseudo_elements,
    }
}

#[cfg(test)]
mod tests {
    use crate::values::properties::table::{docs, PROPERTIES};
    use crate::values::registry::registry;

    #[test]
    fn documents_every_property_once() {
        let documented: usize = docs().map(|(names, ..)| names.len()).sum();
        assert_eq!(documented, PROPERTIES.len());
        assert_eq!(registry().properties.len(), PROPERTIES.len());
    }
}
