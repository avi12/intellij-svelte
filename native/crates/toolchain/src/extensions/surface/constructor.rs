//! How the generated class constructs its base type. The generated class itself takes no constructor arguments, the
//! simplest of the shapes the platform accepts for an extension (`()`, `(CoroutineScope)`, `(Application)`,
//! `(Application, CoroutineScope)`), which every point accepts.

use crate::extensions::surface::Surface;

/// The zero of a Kotlin type a constructor argument can be made up of.
fn zero(jvm_type: &str) -> Option<&'static str> {
    Some(match jvm_type {
        "Boolean" => "false",
        "Byte" => "0.toByte()",
        "Short" => "0.toShort()",
        "Int" => "0",
        "Long" => "0L",
        "Float" => "0f",
        "Double" => "0.0",
        "Char" => "' '",
        "String" => "\"\"",
        _ => return None,
    })
}

/// The arguments the generated class gives its base type's constructor: none when the base has a constructor
/// without parameters (or none at all, as an interface), else the first constructor whose parameters are all
/// numbers, booleans, strings or nullable; or why no constructor can be called without values from the user.
pub(crate) fn base_constructor_arguments(
    surface: &Surface<'_>,
) -> Result<Vec<&'static str>, String> {
    let constructors = &surface.constructors;
    let has_constructor_without_parameters =
        constructors.is_empty() || constructors.iter().any(Vec::is_empty);
    if has_constructor_without_parameters {
        return Ok(Vec::new());
    }
    for parameters in constructors {
        let values: Option<Vec<&'static str>> = parameters
            .iter()
            .map(|parameter| {
                if parameter.is_nullable {
                    Some("null")
                } else {
                    zero(&parameter.type_text)
                }
            })
            .collect();
        if let Some(values) = values {
            return Ok(values);
        }
    }
    let shown: Vec<String> = constructors
        .iter()
        .map(|parameters| {
            let types: Vec<&str> = parameters
                .iter()
                .map(|parameter| parameter.type_text.as_str())
                .collect();
            format!("({})", types.join(", "))
        })
        .collect();
    Err(format!(
        "its constructor needs objects of the IDE ({}) that the generated class cannot make up",
        shown.join(" or ")
    ))
}
