//! The element of `plugin.xml` that registers an extension's class.

use serde_json::Value;

use crate::extensions::plan::point::ResolvedPoint;
use crate::javascript::value as javascript;
use crate::extensions::text::ordered::OrderedMap;
use crate::extensions::text::xml::empty_element;

/// The lines of the element, from the point, the generated class's full name and the attributes the extension file
/// gives; or the reason they do not fit the point.
pub(crate) fn render_point_element(
    point: &ResolvedPoint<'_>,
    class_name: String,
    attributes: &OrderedMap<Value>,
) -> Result<Vec<String>, String> {
    let is_known = |name: &str| {
        point
            .attributes
            .iter()
            .any(|attribute| attribute.name == name)
    };
    let unknown: Vec<&str> = attributes.keys().filter(|name| !is_known(name)).collect();
    if !unknown.is_empty() {
        let known: Vec<&str> = point
            .attributes
            .iter()
            .map(|attribute| attribute.name.as_str())
            .collect();
        let listed = if known.is_empty() {
            "none".to_owned()
        } else {
            known.join(", ")
        };
        return Err(format!(
            "{} is not an attribute of <{}>; its attributes are {listed}",
            unknown.join(", "),
            point.element
        ));
    }
    let missing: Vec<&str> = point
        .attributes
        .iter()
        .filter(|attribute| attribute.is_required && !attributes.has(&attribute.name))
        .map(|attribute| attribute.name.as_str())
        .collect();
    if !missing.is_empty() {
        let placeholders: Vec<String> = missing.iter().map(|name| format!("{name}: ...")).collect();
        return Err(format!(
            "<{}> needs the attribute {}: add `attributes: {{ {} }}` to the options",
            point.element,
            missing.join(", "),
            placeholders.join(", ")
        ));
    }
    let mut pairs = Vec::with_capacity(attributes.0.len() + 1);
    pairs.push((point.class_attribute, class_name));
    pairs.extend(
        attributes
            .0
            .iter()
            .map(|(name, value)| (name.as_str(), javascript::string(value))),
    );
    Ok(vec![empty_element(point.element, &pairs)])
}
