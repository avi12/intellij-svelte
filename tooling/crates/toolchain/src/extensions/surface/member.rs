//! One member of the model as the generated class sees it: its types written in Kotlin, or why they cannot be.

use std::borrow::Cow;

use crate::extensions::jvm::kotlin_types::{write_kotlin_type, KotlinContext, Unsupported};
use crate::extensions::jvm::signature::{JvmType, MethodSignature};
use crate::extensions::model::{ApiStatus, ModelMember};
use crate::extensions::policy::table::{is_kotlin_extension_member, is_kotlin_property_member};

const CONTINUATION: &str = "kotlin.coroutines.Continuation";
const RESERVED_NAMES: [&str; 23] = [
    "in",
    "is",
    "as",
    "fun",
    "val",
    "var",
    "when",
    "object",
    "typeof",
    "default",
    "delete",
    "new",
    "function",
    "class",
    "this",
    "null",
    "true",
    "false",
    "package",
    "interface",
    "return",
    "const",
    "let",
];
const RETIRED: [ApiStatus; 4] = [
    ApiStatus::Deprecated,
    ApiStatus::ScheduledForRemoval,
    ApiStatus::Obsolete,
    ApiStatus::Internal,
];

/// The Kotlin text of each parameter's type (with its `?`) and of the result.
#[derive(Debug)]
pub(crate) struct KotlinSpelling {
    pub(crate) parameters: Vec<String>,
    pub(crate) result: String,
}

/// One method a generated class overrides.
#[derive(Debug)]
#[expect(
    clippy::struct_excessive_bools,
    reason = "independent facts of the model's member, as the TypeScript build keeps them"
)]
pub(crate) struct SurfaceMember<'m> {
    pub(crate) name: &'m str,
    pub(crate) is_abstract: bool,
    pub(crate) is_suspend: bool,
    pub(crate) is_retired: bool,
    pub(crate) owner: &'m str,
    /// The Kotlin property a getter of a Kotlin type is, which is overridden as `override val`.
    pub(crate) property_name: Option<Cow<'m, str>>,
    /// The parameters as the JVM types them, the continuation of a suspend method left out.
    pub(crate) parameters: &'m [JvmType],
    /// What the model calls each parameter, when TypeScript and Kotlin can use the name; else `argN`.
    pub(crate) parameter_names: Vec<Cow<'m, str>>,
    pub(crate) nullable_parameters: Vec<bool>,
    pub(crate) result: &'m JvmType,
    pub(crate) is_result_nullable: bool,
    /// The member's types in Kotlin, or why they cannot be written.
    pub(crate) kotlin: Result<KotlinSpelling, String>,
}

fn is_identifier(name: &str) -> bool {
    let mut characters = name.chars();
    characters
        .next()
        .is_some_and(|first| first.is_ascii_lowercase())
        && characters.all(|character| character.is_ascii_alphanumeric())
}

fn usable_name(name: Option<&str>) -> Option<&str> {
    name.filter(|text| is_identifier(text) && !RESERVED_NAMES.contains(text))
}

/// The `get`/`is` getter's split, as `^(get|is)([A-Z]\w*)$` matches it.
fn getter_rest(name: &str) -> Option<(&str, &str)> {
    let (prefix, rest) = if let Some(rest) = name.strip_prefix("get") {
        ("get", rest)
    } else {
        ("is", name.strip_prefix("is")?)
    };
    let mut characters = rest.chars();
    let is_match = characters
        .next()
        .is_some_and(|first| first.is_ascii_uppercase())
        && characters.all(|character| character.is_ascii_alphanumeric() || character == '_');
    is_match.then_some((prefix, rest))
}

fn property_of<'m>(
    member: &'m ModelMember,
    owner: &str,
    parameter_count: usize,
    result: &JvmType,
) -> Option<Cow<'m, str>> {
    let name = member.name.as_str();
    let is_listed =
        member.is_kotlin_property == Some(true) || is_kotlin_property_member(owner, name);
    let is_not_getter = !is_listed || parameter_count > 0 || result.is_primitive('V');
    if is_not_getter {
        return None;
    }
    let (prefix, rest) = getter_rest(name)?;
    let is_boolean_getter = prefix == "is";
    if is_boolean_getter {
        return Some(Cow::Borrowed(name));
    }
    let mut characters = rest.chars();
    let first = characters.next()?;
    Some(Cow::Owned(first.to_lowercase().chain(characters).collect()))
}

fn written(
    member: &ModelMember,
    owner: &str,
    signature: &MethodSignature,
    typed: (&[JvmType], &JvmType, bool),
    context: KotlinContext<'_>,
) -> Result<KotlinSpelling, Unsupported> {
    let (parameters, result, is_result_nullable) = typed;
    if !signature.formals.is_empty() {
        return Err(Unsupported("it is a generic method".to_owned()));
    }
    let is_extension = member
        .parameters
        .first()
        .and_then(|parameter| parameter.name.as_deref())
        .is_some_and(|name| name.starts_with("$this$"))
        || is_kotlin_extension_member(owner, &member.name);
    if is_extension {
        return Err(Unsupported(
            "it is a Kotlin extension function, which TypeScript has no way to write".to_owned(),
        ));
    }
    let is_lazy = parameters.iter().any(
        |jvm_type| matches!(jvm_type, JvmType::Class { name, .. } if &**name == "kotlin.Lazy"),
    );
    if is_lazy {
        return Err(Unsupported(
            "the model does not say whether what its Lazy parameter holds may be null".to_owned(),
        ));
    }
    let mut written_parameters = Vec::with_capacity(parameters.len());
    for (i_parameter, jvm_type) in parameters.iter().enumerate() {
        let mut text = String::new();
        write_kotlin_type(&mut text, jvm_type, context)?;
        let is_nullable_object = !matches!(jvm_type, JvmType::Primitive { .. })
            && member.is_parameter_nullable(i_parameter);
        if is_nullable_object {
            text.push('?');
        }
        written_parameters.push(text);
    }
    let mut text = String::new();
    write_kotlin_type(&mut text, result, context)?;
    let is_nullable_result = is_result_nullable && !matches!(result, JvmType::Primitive { .. });
    if is_nullable_result {
        text.push('?');
    }
    Ok(KotlinSpelling {
        parameters: written_parameters,
        result: text,
    })
}

/// Describes one member of the model for the generated class, from its signature read once, the type that declares
/// it, and what that type's variables stand for.
pub(crate) fn describe_member<'m>(
    member: &'m ModelMember,
    signature: &'m MethodSignature,
    owner: &'m str,
    context: KotlinContext<'_>,
) -> SurfaceMember<'m> {
    let all = signature.parameters.as_slice();
    let parameters = if member.is_suspend {
        all.split_last().map_or(all, |(_, rest)| rest)
    } else {
        all
    };
    let suspend_result = all.last().and_then(|continuation| match continuation {
        JvmType::Class { name, args } if &**name == CONTINUATION => {
            args.first().and_then(|argument| argument.jvm_type.as_ref())
        }
        _ => None,
    });
    let result = if member.is_suspend {
        suspend_result.unwrap_or(&signature.result)
    } else {
        &signature.result
    };
    // What a suspend method's `Object` result may be null is not in the model, and a non-null answer fits either way.
    let is_result_nullable = member.is_return_nullable == Some(true) && !member.is_suspend;
    let kotlin = written(
        member,
        owner,
        signature,
        (parameters, result, is_result_nullable),
        context,
    )
    .map_err(|Unsupported(reason)| reason);
    SurfaceMember {
        name: &member.name,
        is_abstract: member.is_abstract,
        is_suspend: member.is_suspend,
        is_retired: member
            .api_status
            .iter()
            .any(|status| RETIRED.contains(status)),
        owner,
        property_name: if member.is_suspend {
            None
        } else {
            property_of(member, owner, parameters.len(), result)
        },
        parameters,
        parameter_names: (0..parameters.len())
            .map(|index| {
                let name = member
                    .parameters
                    .get(index)
                    .and_then(|parameter| parameter.name.as_deref());
                usable_name(name).map_or_else(|| Cow::Owned(format!("arg{index}")), Cow::Borrowed)
            })
            .collect(),
        nullable_parameters: (0..parameters.len())
            .map(|index| member.is_parameter_nullable(index))
            .collect(),
        result,
        is_result_nullable,
        kotlin,
    }
}
