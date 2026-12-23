//! The steps of the `@keyframes` rule an element's animation names.

use std::sync::Arc;

use crate::javascript::number::format_number;
use crate::javascript::object::{JsObject, WireValue};
use crate::stylesheet::Stylesheet;
use crate::values::motion::{is_animatable_key, EMPTIABLE};
use crate::values::property_of;

// The keys a step's declaration writes, when every one of them can move.
fn movable(property: &str, resolved: &str) -> Option<Vec<(String, WireValue)>> {
    let translation = property_of(property)?.translate(resolved).ok()?;
    let entries: Vec<(String, WireValue)> = translation
        .iter()
        .filter_map(|(key, value)| {
            let key = key.to_string();
            let is_value_wirevalue_null_unmatched = *value != WireValue::Null;
            if is_value_wirevalue_null_unmatched {
                return Some((key, value.clone()));
            }

            let is_none = EMPTIABLE.contains(&key.as_str());
            is_none.then(|| (key, WireValue::List(Vec::new())))
        })
        .collect();
    let is_movable = !entries.is_empty() && entries.iter().all(|(key, _)| is_animatable_key(key));
    is_movable.then_some(entries)
}

/// The wire form of the last `@keyframes` of that name, or `None` with the reason reported.
pub(crate) fn resolve_keyframes(
    name: &str,
    sheets: &[Arc<Stylesheet>],
    resolve_value: impl Fn(&str, &str) -> Option<String>,
    problems: &mut Vec<String>,
) -> Option<JsObject> {
    let Some(frames) = sheets
        .iter()
        .rev()
        .find_map(|sheet| sheet.keyframes.get(name))
    else {
        problems.push(format!("animation: {name} names no @keyframes rule"));
        return None;
    };

    let mut steps = JsObject::new();
    for frame in frames {
        let offset = format_number(frame.offset);
        let mut step = match steps.get(&offset) {
            Some(WireValue::Object(found)) => found.clone(),
            _ => JsObject::new(),
        };
        for declaration in &frame.declarations {
            let (property, value) = (&declaration.property, &declaration.value);
            let entries =
                resolve_value(property, value).and_then(|resolved| movable(property, &resolved));
            let Some(entries) = entries else {
                problems.push(format!(
                    "@keyframes {name} {{ {property}: {value} }} cannot move, or is not a value the engine reads"
                ));
                continue;
            };

            for (key, written) in entries {
                step.insert(key, written);
            }
        }

        steps.insert(offset, WireValue::Object(step));
    }

    (!steps.is_empty()).then_some(steps)
}
