//! A JVM type as Kotlin source.

use std::borrow::Cow;
use std::sync::Arc;

use crate::extensions::jvm::signature::{JvmType, TypeArgument, Variance};

/// How many type arguments a class takes; a raw use of a generic class is written with stars.
pub(crate) type Arity<'a> = &'a (dyn Fn(&str) -> usize + Sync);

/// A type or member the generated Kotlin cannot spell; the message says why, for the build error.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Unsupported(pub(crate) String);

/// What each type variable of a class stands for: the Kotlin text its type argument is written as.
#[derive(Debug, Clone, Default)]
pub(crate) struct TypeEnvironment {
    entries: Vec<(Arc<str>, String)>,
    /// What the JVM types a variable as, where an argument says more than `Any`.
    erasures: Vec<(Arc<str>, JvmType)>,
}

impl TypeEnvironment {
    /// An environment from its entries; a repeated name means its last text.
    pub(crate) fn new(entries: Vec<(Arc<str>, String)>) -> Self {
        Self {
            entries,
            erasures: Vec::new(),
        }
    }

    /// The same environment where the variables are also given their JVM types.
    pub(crate) fn erased_as(mut self, erasures: Vec<(Arc<str>, JvmType)>) -> Self {
        self.erasures = erasures;
        self
    }

    /// The environment with more variables in scope, each given as its text and name.
    pub(crate) fn with(&self, more: impl Iterator<Item = (String, Arc<str>)>) -> Self {
        let mut inner = self.clone();
        inner.entries.extend(more.map(|(text, name)| (name, text)));
        inner
    }

    /// What the JVM types a variable as, when an argument says.
    pub(crate) fn erasure(&self, name: &str) -> Option<&JvmType> {
        self.erasures
            .iter()
            .rev()
            .find(|(variable, _)| &**variable == name)
            .map(|(_, jvm_type)| jvm_type)
    }

    pub(crate) fn get(&self, name: &str) -> Option<&str> {
        self.entries
            .iter()
            .rev()
            .find(|(variable, _)| &**variable == name)
            .map(|(_, text)| text.as_str())
    }
}

/// What the Kotlin writer needs besides the type.
#[derive(Clone, Copy)]
pub(crate) struct KotlinContext<'a> {
    pub(crate) environment: &'a TypeEnvironment,
    pub(crate) arity: Arity<'a>,
}

fn primitive_name(code: char) -> &'static str {
    match code {
        'Z' => "Boolean",
        'B' => "Byte",
        'C' => "Char",
        'S' => "Short",
        'I' => "Int",
        'J' => "Long",
        'F' => "Float",
        'D' => "Double",
        _ => "Unit",
    }
}

/// Java names Kotlin has its own type for; every other class is written by its full name.
fn kotlin_name(name: &str) -> Option<&'static str> {
    Some(match name {
        "java.lang.Object" => "Any",
        "java.lang.String" => "String",
        "java.lang.CharSequence" => "CharSequence",
        "java.lang.Number" => "Number",
        "java.lang.Integer" => "Int",
        "java.lang.Long" => "Long",
        "java.lang.Short" => "Short",
        "java.lang.Byte" => "Byte",
        "java.lang.Character" => "Char",
        "java.lang.Boolean" => "Boolean",
        "java.lang.Double" => "Double",
        "java.lang.Float" => "Float",
        "java.lang.Iterable" => "Iterable",
        "java.lang.Comparable" => "Comparable",
        "java.lang.annotation.Annotation" => "Annotation",
        "java.lang.Throwable" => "Throwable",
        "java.util.Collection" => "Collection",
        "java.util.List" => "List",
        "java.util.Set" => "Set",
        "java.util.Map" => "Map",
        "java.util.Map$Entry" => "Map.Entry",
        "java.util.Iterator" => "Iterator",
        "java.util.ListIterator" => "ListIterator",
        "kotlin.Unit" => "Unit",
        _ => return None,
    })
}

/// Declaration-site variance: `List<out X>` is only a redundant way to say `List<X>`.
fn is_covariant(kotlin: &str) -> bool {
    matches!(
        kotlin,
        "List" | "Set" | "Collection" | "Iterable" | "Iterator" | "ListIterator" | "Map.Entry"
    )
}

/// A Java wildcard `? super X` on a collection is only expressible on the mutable Kotlin type.
fn mutable_name(kotlin: &str) -> Option<&'static str> {
    Some(match kotlin {
        "Collection" => "MutableCollection",
        "List" => "MutableList",
        "Set" => "MutableSet",
        "Iterable" => "MutableIterable",
        _ => return None,
    })
}

pub(crate) fn is_function_type(name: &str) -> bool {
    name.strip_prefix("kotlin.jvm.functions.Function")
        .is_some_and(|digits| {
            !digits.is_empty() && digits.chars().all(|digit| digit.is_ascii_digit())
        })
}

struct ArgumentStyle {
    is_covariant: bool,
    is_function: bool,
}

fn write_argument(
    out: &mut String,
    argument: &TypeArgument,
    context: KotlinContext<'_>,
    style: &ArgumentStyle,
) -> Result<(), Unsupported> {
    let Some(jvm_type) = argument
        .jvm_type
        .as_ref()
        .filter(|_| argument.variance != Variance::Star)
    else {
        out.push('*');
        return Ok(());
    };
    let is_plain = style.is_function
        || argument.variance == Variance::Invariant
        || (argument.variance == Variance::Covariant && style.is_covariant);
    if !is_plain {
        let is_covariant = argument.variance == Variance::Covariant;
        out.push_str(if is_covariant { "out " } else { "in " });
    }
    write_kotlin_type(out, jvm_type, context)
}

fn write_function_type(
    out: &mut String,
    args: &[TypeArgument],
    context: KotlinContext<'_>,
) -> Result<(), Unsupported> {
    let style = ArgumentStyle {
        is_covariant: true,
        is_function: true,
    };
    out.push('(');
    let (last, parameters) = match args.split_last() {
        Some((last, parameters)) => (Some(last), parameters),
        None => (None, args),
    };
    for (i_argument, argument) in parameters.iter().enumerate() {
        let is_later = i_argument > 0;
        if is_later {
            out.push_str(", ");
        }
        write_argument(out, argument, context, &style)?;
    }
    out.push_str(") -> ");
    if let Some(argument) = last {
        return write_argument(out, argument, context, &style);
    }
    out.push_str("Unit");
    Ok(())
}

fn write_class(
    out: &mut String,
    name: &str,
    args: &[TypeArgument],
    context: KotlinContext<'_>,
) -> Result<(), Unsupported> {
    if is_function_type(name) {
        return write_function_type(out, args, context);
    }
    let kotlin: Cow<'_, str> =
        kotlin_name(name).map_or_else(|| Cow::Owned(name.replace('$', ".")), Cow::Borrowed);
    if args.is_empty() {
        out.push_str(&kotlin);
        let stars = (context.arity)(name);
        let is_raw_generic = stars > 0;
        if is_raw_generic {
            out.push('<');
            out.push_str(&vec!["*"; stars].join(", "));
            out.push('>');
        }
        return Ok(());
    }
    let has_contravariant = args
        .iter()
        .any(|argument| argument.variance == Variance::Contravariant);
    let written = if has_contravariant {
        mutable_name(&kotlin)
    } else {
        None
    };
    let style = ArgumentStyle {
        is_covariant: is_covariant(&kotlin) && written.is_none(),
        is_function: false,
    };
    out.push_str(written.unwrap_or(&kotlin));
    out.push('<');
    for (i_argument, argument) in args.iter().enumerate() {
        let is_later = i_argument > 0;
        if is_later {
            out.push_str(", ");
        }
        write_argument(out, argument, context, &style)?;
    }
    out.push('>');
    Ok(())
}

/// Appends a JVM type as Kotlin source, written out in full (no imports); fails for a type variable that has no
/// entry, which is one of a generic method.
pub(crate) fn write_kotlin_type(
    out: &mut String,
    jvm_type: &JvmType,
    context: KotlinContext<'_>,
) -> Result<(), Unsupported> {
    match jvm_type {
        JvmType::Primitive { code } => out.push_str(primitive_name(*code)),
        JvmType::Variable { name } => {
            let bound = context.environment.get(name).ok_or_else(|| {
                Unsupported(format!(
                    "the type variable {name} belongs to a generic method"
                ))
            })?;
            out.push_str(bound);
        }
        JvmType::Array { element } => {
            if let JvmType::Primitive { code } = **element {
                out.push_str(primitive_name(code));
                out.push_str("Array");
            } else {
                out.push_str("Array<");
                write_kotlin_type(out, element, context)?;
                out.push('>');
            }
        }
        JvmType::Class { name, args } => write_class(out, name, args, context)?,
        JvmType::Spelled { text } => out.push_str(text),
    }
    Ok(())
}

/// A JVM type as Kotlin source.
pub(crate) fn kotlin_type(
    jvm_type: &JvmType,
    context: KotlinContext<'_>,
) -> Result<String, Unsupported> {
    let mut out = String::new();
    write_kotlin_type(&mut out, jvm_type, context)?;
    Ok(out)
}
