//! What Kotlin declares of a member (the model reads it from `@kotlin.Metadata`), and its types as Kotlin source.

use serde::Deserialize;

use crate::extensions::jvm::kotlin_types::{KotlinContext, Unsupported};

const CONTINUATION: &str = "kotlin.coroutines.Continuation";

/// Which declaration a JVM method is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum DeclarationKind {
    Function,
    Getter,
    Setter,
}

/// A member as Kotlin declares it.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct KotlinMember {
    pub(crate) kind: DeclarationKind,
    pub(crate) name: String,
    /// A `var`, seen from its getter or setter.
    #[serde(default)]
    pub(crate) is_mutable: bool,
    pub(crate) type_parameters: Vec<KotlinTypeParameter>,
    pub(crate) receiver: Option<KotlinType>,
    pub(crate) parameters: Vec<KotlinType>,
    pub(crate) result: KotlinType,
}

impl KotlinMember {
    /// The types in the order the JVM method takes them: an extension's receiver first.
    pub(crate) fn inputs(&self) -> impl Iterator<Item = &KotlinType> {
        self.receiver.iter().chain(&self.parameters)
    }
}

#[derive(Debug, Clone, Deserialize)]
pub(crate) struct KotlinTypeParameter {
    pub(crate) name: String,
    pub(crate) bounds: Vec<KotlinType>,
}

/// A class by its binary name, or a type variable.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct KotlinType {
    #[serde(rename = "class")]
    pub(crate) class_name: Option<String>,
    pub(crate) variable: Option<String>,
    #[serde(default)]
    pub(crate) arguments: Vec<KotlinArgument>,
    #[serde(default)]
    pub(crate) is_nullable: bool,
    #[serde(default)]
    pub(crate) is_suspend: bool,
    #[serde(default)]
    pub(crate) is_definitely_non_null: bool,
}

/// One type argument; no type is `*`.
#[derive(Debug, Clone, Deserialize)]
pub(crate) struct KotlinArgument {
    pub(crate) variance: Option<String>,
    #[serde(rename = "type")]
    pub(crate) kotlin_type: Option<KotlinType>,
}

impl KotlinType {
    /// Adds every class the type names.
    pub(crate) fn class_names<'t>(&'t self, into: &mut Vec<&'t str>) {
        into.extend(self.class_name.as_deref());
        for argument in &self.arguments {
            if let Some(inner) = &argument.kotlin_type {
                inner.class_names(into);
            }
        }
    }
}

fn is_function_class(name: &str) -> bool {
    name.strip_prefix("kotlin.Function").is_some_and(|digits| {
        !digits.is_empty() && digits.bytes().all(|byte| byte.is_ascii_digit())
    })
}

fn write_arguments(
    out: &mut String,
    arguments: &[KotlinArgument],
    context: KotlinContext<'_>,
) -> Result<(), Unsupported> {
    for (i_argument, argument) in arguments.iter().enumerate() {
        let is_later = i_argument > 0;
        if is_later {
            out.push_str(", ");
        }
        let Some(inner) = &argument.kotlin_type else {
            out.push('*');
            continue;
        };
        if let Some(variance) = &argument.variance {
            out.push_str(variance);
            out.push(' ');
        }
        write_declared_type(out, inner, context)?;
    }
    Ok(())
}

fn write_function(
    out: &mut String,
    function: &KotlinType,
    context: KotlinContext<'_>,
) -> Result<(), Unsupported> {
    let Some((mut result, mut parameters)) = function.arguments.split_last() else {
        return Err(Unsupported("a function type without a result".to_owned()));
    };
    // The metadata keeps a suspend type's compiled form, `(P, Continuation<R>) -> Any?`
    if function.is_suspend {
        let compiled = parameters.split_last().and_then(|(continuation, before)| {
            let inner = continuation.kotlin_type.as_ref()?;
            let is_continuation = inner.class_name.as_deref() == Some(CONTINUATION);
            Some((inner.arguments.first().filter(|_| is_continuation)?, before))
        });
        if let Some((answered, before)) = compiled {
            result = answered;
            parameters = before;
        }
    }
    if function.is_nullable {
        out.push('(');
    }
    if function.is_suspend {
        out.push_str("suspend ");
    }
    out.push('(');
    write_arguments(out, parameters, context)?;
    out.push_str(") -> ");
    write_arguments(out, std::slice::from_ref(result), context)?;
    if function.is_nullable {
        out.push_str(")?");
    }
    Ok(())
}

/// Appends a declared type as Kotlin source, written out in full; fails for a type variable that is not in scope.
pub(crate) fn write_declared_type(
    out: &mut String,
    declared: &KotlinType,
    context: KotlinContext<'_>,
) -> Result<(), Unsupported> {
    if let Some(variable) = &declared.variable {
        let text = context
            .environment
            .get(variable)
            .ok_or_else(|| Unsupported(format!("the type variable {variable} is not in scope")))?;
        out.push_str(text);
        let is_marked = declared.is_nullable && !text.ends_with('?');
        if is_marked {
            out.push('?');
        }
        if declared.is_definitely_non_null {
            out.push_str(" & Any");
        }
        return Ok(());
    }
    let name = declared.class_name.as_deref().unwrap_or("kotlin.Any");
    if is_function_class(name) {
        return write_function(out, declared, context);
    }
    out.push_str(&name.replace('$', "."));
    if !declared.arguments.is_empty() {
        out.push('<');
        write_arguments(out, &declared.arguments, context)?;
        out.push('>');
    }
    if declared.is_nullable {
        out.push('?');
    }
    Ok(())
}
