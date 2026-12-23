//! Plans one extension: checks it against the model and writes its class, its
//! line of `plugin.xml` and the shapes of its answers.

mod answer;
mod awareness;
mod declaration;
mod emit;
mod internal;
mod methods;
pub(crate) mod point;
#[cfg(test)]
mod tests;
mod xml;

use serde::de::IgnoredAny;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::extensions::model::IndexedModel;
use crate::extensions::policy::wait::{Wait, WaitOverride};
use crate::extensions::shape::adapters::{adapter_for, Adapter};
use crate::extensions::shape::Shape;
use crate::extensions::surface::build_surface;
use crate::extensions::surface::constructor::base_constructor_arguments;
use crate::extensions::surface::exposed::expose_members;
use crate::extensions::text::kotlin::{generated_class, KotlinFile};
use crate::extensions::text::ordered::OrderedMap;
use awareness::{agreeing_attributes, awareness_of, Need};
use emit::{render_extension_class, ExtensionClass};
use internal::uses_internal;
use methods::{plan_methods, Given, PlannedMethod};
use point::{resolve_point, ResolvedPoint};

/// Why an extension cannot be planned: a refusal the extension's name prefixes, or an error that stands as it is.
#[derive(Debug)]
pub(crate) enum PlanError {
    Refused(String),
    Fatal(String),
}

/// What `extensions: { ... }` in the config may say.
#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct PointRules {
    /// Allows points and base types marked `@ApiStatus.Internal`, which the Marketplace verifier rejects.
    #[serde(default)]
    pub(crate) allow_internal: Option<bool>,
}

/// The options an extension file gives besides its methods.
#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct RawOptions {
    /// Accepted and not read: the caller names the id it plans under.
    #[serde(default, rename = "id")]
    _id: Option<IgnoredAny>,
    #[serde(default)]
    attributes: Option<OrderedMap<Value>>,
    #[serde(default)]
    waits: Option<OrderedMap<WaitOverride>>,
    /// What the methods cannot do without, so the platform must leave the extension out where the project lacks it.
    #[serde(default)]
    needs: Vec<Need>,
}

/// An extension as the extension file gives it; a method given as a function is `{ "$function": true }`.
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct RawExtension {
    pub(crate) point: String,
    implementation: OrderedMap<Value>,
    #[serde(default)]
    options: Option<RawOptions>,
}

impl RawExtension {
    /// An extension that gives no method, with the attributes it is planned with.
    pub(crate) fn bare(point: String, attributes: OrderedMap<Value>) -> Self {
        Self {
            point,
            implementation: OrderedMap::default(),
            options: Some(RawOptions {
                _id: None,
                attributes: Some(attributes),
                waits: None,
                needs: Vec::new(),
            }),
        }
    }
}

/// What the build keeps of one extension.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct PlannedExtension {
    id: String,
    point: String,
    /// A module the descriptor must depend on for the point.
    #[serde(skip_serializing_if = "Option::is_none")]
    dependency: Option<&'static str>,
    /// The bundled plugin of the point: the class compiles against it and registers behind an optional dependency.
    #[serde(skip_serializing_if = "Option::is_none")]
    plugin: Option<String>,
    /// The `defaultExtensionNs` of `xml`, when it is not `com.intellij`.
    #[serde(skip_serializing_if = "Option::is_none")]
    namespace: Option<String>,
    class_name: String,
    /// The Kotlin file for the host project.
    kotlin: KotlinFile,
    /// The `<extensions>` child that registers the class.
    xml: Vec<String>,
    /// The shape of every answer Node gives, by method, which the app checks answers against.
    shapes: OrderedMap<Shape>,
}

fn pascal(id: &str) -> String {
    let mut out = String::with_capacity(id.len());
    for word in id
        .split(|character: char| !character.is_ascii_alphanumeric())
        .filter(|word| !word.is_empty())
    {
        let mut characters = word.chars();
        if let Some(first) = characters.next() {
            out.push(first.to_ascii_uppercase());
            out.push_str(characters.as_str());
        }
    }
    out
}

/// Moves a sealed point to the permitted subtype that has every method the extension gives.
fn choose_subtype<'m>(
    model: &'m IndexedModel,
    point: &mut ResolvedPoint<'m>,
    extension: &RawExtension,
) {
    if point.alternatives.is_empty() {
        return;
    }
    let has_every_method = |base_type: &&str| {
        build_surface(model, base_type).is_ok_and(|surface| {
            extension
                .implementation
                .keys()
                .all(|name| surface.members.iter().any(|member| member.name == name))
        })
    };
    let chosen = std::iter::once(point.base_type)
        .chain(point.alternatives.iter().copied())
        .find(has_every_method);
    if let Some(chosen) = chosen {
        point.base_type = chosen;
    }
}

/// The shape of every answer Node gives: of each method it is asked for, and of the methods the adapter adds.
fn answer_shapes(
    planned: Vec<PlannedMethod<'_, '_>>,
    adapter: Option<&Adapter>,
) -> OrderedMap<Shape> {
    let mut shapes = OrderedMap::default();
    for method in planned
        .into_iter()
        .filter(|method| method.policy.wait != Wait::Constant)
    {
        shapes.set(method.member.name.to_owned(), method.shape);
    }
    for method in adapter.map_or(&[][..], |adapter| adapter.methods) {
        shapes.set(method.name.to_owned(), method.shape());
    }
    shapes
}

/// Plans one extension: `is_strict` for an extension file (only the methods it gives are overridden and anything it
/// cannot answer is an error), else every method that can be answered is, which is how the catalog is proven. The
/// error names the extension, the point and the fix.
pub(crate) fn plan_extension(
    model: &IndexedModel,
    extension: &RawExtension,
    id: &str,
    rules: &PointRules,
    is_strict: bool,
) -> Result<PlannedExtension, String> {
    let is_internal_allowed = rules.allow_internal == Some(true);
    let mut point = resolve_point(model, &extension.point, is_internal_allowed)?;
    choose_subtype(model, &mut point, extension);
    let refuse = |reason: &str| format!("extension \"{id}\" of {}: {reason}", point.name);
    let surface =
        build_surface(model, point.base_type).map_err(|error| refuse(&error.message()))?;
    let base_arguments = base_constructor_arguments(&surface).map_err(|reason| refuse(&reason))?;
    let adapter = adapter_for(point.base_type);
    let exposed = expose_members(&surface, adapter);
    if !exposed.ambiguous.is_empty() {
        return Err(refuse(&format!(
            "{} has several abstract overloads, which one function cannot implement",
            exposed.ambiguous.join(", ")
        )));
    }
    let empty_waits = OrderedMap::default();
    let empty_attributes = OrderedMap::default();
    let options = extension.options.as_ref();
    let given = Given {
        implementation: &extension.implementation,
        waits: options
            .and_then(|options| options.waits.as_ref())
            .unwrap_or(&empty_waits),
        is_strict,
        class_parameters: &surface.type_parameters,
    };
    let planned = plan_methods(model, point.base_type, &exposed, adapter, &given).map_err(
        |error| match error {
            PlanError::Refused(reason) => refuse(&reason),
            PlanError::Fatal(message) => message,
        },
    )?;
    let is_using_internal = uses_internal(model, point.base_type, &planned);
    let is_refused_internal = is_using_internal && !is_internal_allowed;
    if is_refused_internal {
        return Err(refuse(
            "its methods name Kotlin internal types; set `extensions: { allowInternal: true }` in the config to use it anyway",
        ));
    }
    let awareness = awareness_of(
        point.base_type,
        &surface,
        &extension.implementation,
        options.map_or(&[], |options| options.needs.as_slice()),
    )
    .map_err(|reason| refuse(&reason))?;
    let class_name = format!("Ext{}", pascal(id));
    let kotlin = render_extension_class(ExtensionClass {
        class_name: &class_name,
        extension_id: id,
        point_name: point.name,
        supertype: &surface.supertype,
        type_parameters: &surface.type_parameters,
        constraints: &surface.constraints,
        is_interface: point.is_interface,
        base_arguments: &base_arguments,
        methods: &planned,
        extra_members: adapter
            .map_or_else(Vec::new, |adapter| adapter.members(id, awareness.marker())),
        is_using_internal,
        awareness,
    });
    let attributes = options
        .and_then(|options| options.attributes.as_ref())
        .unwrap_or(&empty_attributes);
    let attributes =
        agreeing_attributes(&point, attributes, awareness).map_err(|reason| refuse(&reason))?;
    let xml = xml::render_point_element(&point, generated_class(&class_name), &attributes)
        .map_err(|reason| refuse(&reason))?;
    Ok(PlannedExtension {
        id: id.to_owned(),
        point: point.name.to_owned(),
        dependency: point.dependency,
        plugin: point.plugin.map(str::to_owned),
        namespace: (point.namespace != point::PLATFORM).then(|| point.namespace.to_owned()),
        class_name,
        kotlin,
        xml,
        shapes: answer_shapes(planned, adapter),
    })
}
