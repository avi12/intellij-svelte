//! Which extension point an extension is for, and what the model says it takes:
//! every refusal names the point and the fix.

use crate::extensions::model::IndexedModel;
use crate::extensions::policy::table::HOT_BASE_TYPES;
use crate::metadata::{ApiStatus, BeanAttribute, ExtensionPoint, PointKind, TypeKind};

/// The id of the platform core, and the namespace of the points named after it.
pub(crate) const PLATFORM: &str = "com.intellij";
const VCS_PLUGIN: &str = "com.intellij.platform.vcs";
const VCS_MODULE: &str = "com.intellij.modules.vcs";
const DEFAULT_CLASS_ATTRIBUTE: &str = "implementation";
const NEAREST_COUNT: usize = 4;
// Sorts a name that contains what was written before every one that merely resembles it.
const CONTAINS_BONUS: i64 = 100;

/// What a plugin needs to use a point, by the plugin that declares it.
#[derive(Debug, Clone, Copy)]
struct Origin<'m> {
    /// A module of the platform the plugin depends on; none for the core.
    dependency: Option<&'static str>,
    /// The bundled plugin whose classes the generated one compiles against.
    plugin: Option<&'m str>,
}

fn origin_of(declaring_plugin: &str) -> Origin<'_> {
    match declaring_plugin {
        PLATFORM => Origin {
            dependency: None,
            plugin: None,
        },
        VCS_PLUGIN => Origin {
            dependency: Some(VCS_MODULE),
            plugin: None,
        },
        plugin => Origin {
            dependency: None,
            plugin: Some(plugin),
        },
    }
}

/// The `defaultExtensionNs` and element that spell a point's name in `plugin.xml`.
fn element_of(name: &str) -> (&str, &str) {
    if let Some(element) = name
        .strip_prefix(PLATFORM)
        .and_then(|rest| rest.strip_prefix('.'))
    {
        return (PLATFORM, element);
    }
    name.rsplit_once('.').unwrap_or(("", name))
}

/// An extension point as the generated class needs it.
#[derive(Debug)]
pub(crate) struct ResolvedPoint<'m> {
    pub(crate) name: &'m str,
    pub(crate) base_type: &'m str,
    /// The other subtypes a sealed base permits, tried when an extension's methods are not of the first.
    pub(crate) alternatives: Vec<&'m str>,
    pub(crate) is_abstract_class: bool,
    /// Whether the generated class implements the base type, or else extends it and calls its constructor.
    pub(crate) is_interface: bool,
    /// The `defaultExtensionNs` of the element in `plugin.xml`.
    pub(crate) namespace: &'m str,
    /// The element of `plugin.xml`, inside `<extensions>` of the namespace.
    pub(crate) element: &'m str,
    /// The attribute that names the generated class (`implementation`, or a bean's `factoryClass`).
    pub(crate) class_attribute: &'m str,
    /// The other attributes of the element: what the extension must give and what it may.
    pub(crate) attributes: Vec<&'m BeanAttribute>,
    /// A module the plugin must depend on to use the point, when the point is not in the core.
    pub(crate) dependency: Option<&'static str>,
    /// The bundled plugin that declares the point, when it is not the platform's: the registration goes behind an
    /// optional dependency on it, and the class compiles against it.
    pub(crate) plugin: Option<&'m str>,
}

fn distance(left: &str, right: &str) -> usize {
    let mut row: Vec<usize> = (0..=right.chars().count()).collect();
    for (i, left_character) in left.chars().enumerate() {
        let mut diagonal = row.first().copied().unwrap_or(0);
        if let Some(first) = row.first_mut() {
            *first = i + 1;
        }
        for (j, right_character) in right.chars().enumerate() {
            let above = row.get(j + 1).copied().unwrap_or(0);
            let before = row.get(j).copied().unwrap_or(0);
            let cost = usize::from(left_character != right_character);
            if let Some(cell) = row.get_mut(j + 1) {
                *cell = (above + 1).min(before + 1).min(diagonal + cost);
            }
            diagonal = above;
        }
    }
    row.last().copied().unwrap_or(0)
}

/// The point names closest to one that is not in the model: up to four.
fn nearest_names(model: &IndexedModel, name: &str) -> Vec<String> {
    let wanted = name.to_lowercase();
    let mut scored: Vec<(i64, &str)> = model
        .model
        .extension_points
        .iter()
        .map(|point| {
            let lower = point.name.to_lowercase();
            let edits = i64::try_from(distance(&lower, &wanted)).unwrap_or(i64::MAX);
            let bonus = if lower.contains(&wanted) {
                CONTAINS_BONUS
            } else {
                0
            };
            (edits - bonus, point.name.as_str())
        })
        .collect();
    scored.sort_by_key(|(score, _)| *score);
    scored
        .into_iter()
        .take(NEAREST_COUNT)
        .map(|(_, name)| name.to_owned())
        .collect()
}

fn class_attribute_of(point: &ExtensionPoint) -> Option<&BeanAttribute> {
    let mut classes = point
        .attributes
        .iter()
        .filter(|attribute| attribute.implements.is_some());
    let first = classes.next()?;
    classes.next().is_none().then_some(first)
}

/// The subtypes of a sealed type a plugin may implement: interfaces and abstract classes that are not sealed again.
fn open_subtypes<'m>(model: &'m IndexedModel, base_type: &str) -> Vec<&'m str> {
    let permitted = model
        .facts(base_type)
        .map_or(&[][..], |facts| facts.permitted.as_slice());
    permitted
        .iter()
        .filter(|name| {
            let is_extendable = model.find_type(name).is_some_and(|found| {
                matches!(found.kind, TypeKind::Interface | TypeKind::AbstractClass)
            });
            let is_restricted = model
                .facts(name)
                .is_some_and(|facts| facts.is_internal || !facts.permitted.is_empty());
            is_extendable && !is_restricted
        })
        .map(String::as_str)
        .collect()
}

/// Checks that a plugin may implement a base type; for a sealed one, the subtypes it permits.
fn implementable_subtypes<'m>(
    model: &'m IndexedModel,
    base_type: &str,
    is_internal_allowed: bool,
) -> Result<Vec<&'m str>, String> {
    let base_model = model.find_type(base_type);
    let base_status = base_model.map_or(&[][..], |base| base.api_status.as_slice());
    if base_status.contains(&ApiStatus::NonExtendable) {
        return Err(format!(
            "{base_type} is @ApiStatus.NonExtendable: the platform forbids implementing it"
        ));
    }
    let is_refused_internal_base =
        base_status.contains(&ApiStatus::Internal) && !is_internal_allowed;
    if is_refused_internal_base {
        return Err(format!(
            "{base_type} is @ApiStatus.Internal; set `extensions: {{ allowInternal: true }}` in the config to use it anyway"
        ));
    }
    let is_refused_kotlin_internal = model
        .facts(base_type)
        .is_some_and(|facts| facts.is_internal)
        && !is_internal_allowed;
    if is_refused_kotlin_internal {
        return Err(format!(
            "{base_type} is Kotlin internal; set `extensions: {{ allowInternal: true }}` in the config to use it anyway"
        ));
    }
    if let Some(hot) = HOT_BASE_TYPES.iter().find(|rule| rule.matches(base_type)) {
        return Err(format!(
            "{base_type} is called on every keystroke, token or element, so it cannot wait for Node; use {}",
            hot.substitute
        ));
    }
    let is_final = model.facts(base_type).is_some_and(|facts| facts.is_final);
    if is_final {
        return Err(format!(
            "{base_type} is final, so the point takes only the platform's own class: name it under `declarative`"
        ));
    }
    // A sealed type is implemented through a subtype it permits, which is open to everyone
    let subtypes = open_subtypes(model, base_type);
    let is_sealed = model
        .facts(base_type)
        .is_some_and(|facts| !facts.permitted.is_empty());
    let is_closed = is_sealed && subtypes.is_empty();
    if is_closed {
        return Err(format!(
            "{base_type} is sealed and permits no subtype a plugin may implement"
        ));
    }
    Ok(subtypes)
}

/// Looks a point up and checks it can be implemented; the error names the point and the fix when it is unknown,
/// internal or not a class.
pub(crate) fn resolve_point<'m>(
    model: &'m IndexedModel,
    name: &str,
    is_internal_allowed: bool,
) -> Result<ResolvedPoint<'m>, String> {
    let refuse = |reason: String| format!("extension point {name}: {reason}");
    let Some(point) = model.find_point(name) else {
        return Err(refuse(format!(
            "the IDE ({}) has no such point; did you mean {}?",
            model.model.build,
            nearest_names(model, name).join(", ")
        )));
    };
    let is_refused_internal =
        point.api_status.contains(&ApiStatus::Internal) && !is_internal_allowed;
    if is_refused_internal {
        return Err(refuse(
            "it is @ApiStatus.Internal, which the Marketplace verifier rejects; set `extensions: { allowInternal: true }` in the config to use it anyway".to_owned(),
        ));
    }
    let is_bean = point.kind == PointKind::Bean;
    let class_attribute = if is_bean {
        class_attribute_of(point)
    } else {
        None
    };
    let base_type = if is_bean {
        class_attribute.and_then(|attribute| attribute.implements.as_deref())
    } else {
        point.base_type.as_deref()
    };
    let is_class = point.kind == PointKind::Interface
        || point.kind == PointKind::AbstractClass
        || class_attribute.is_some();
    let Some(base_type) = base_type.filter(|_| is_class) else {
        let is_concrete = point.kind == PointKind::Class;
        return Err(refuse(if is_concrete {
            "its base type is a concrete class, which the model does not say is open; extend it with a Kotlin class of your own".to_owned()
        } else {
            "it takes XML attributes only, no class: declare it under `declarative` in intellij-svelte.config.ts".to_owned()
        }));
    };
    let subtypes = implementable_subtypes(model, base_type, is_internal_allowed).map_err(refuse)?;
    let base_type = subtypes.first().copied().unwrap_or(base_type);
    let base_model = model.find_type(base_type);
    let class_name = class_attribute.map(|attribute| attribute.name.as_str());
    let (namespace, element) = element_of(&point.name);
    let origin = origin_of(&point.declaring_plugin);
    Ok(ResolvedPoint {
        alternatives: subtypes.get(1..).unwrap_or_default().to_vec(),
        name: &point.name,
        base_type,
        is_abstract_class: base_model.is_some_and(|base| base.kind == TypeKind::AbstractClass),
        is_interface: base_model.is_some_and(|base| base.kind == TypeKind::Interface),
        namespace,
        element,
        class_attribute: class_name.unwrap_or(DEFAULT_CLASS_ATTRIBUTE),
        attributes: point
            .attributes
            .iter()
            .filter(|attribute| Some(attribute.name.as_str()) != class_name)
            .collect(),
        dependency: origin.dependency,
        plugin: origin.plugin,
    })
}
