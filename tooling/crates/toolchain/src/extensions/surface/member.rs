//! One member of the model as the generated class sees it: its types written in Kotlin, or why they cannot be.

use std::borrow::Cow;

use crate::extensions::jvm::declared::{DeclarationKind, KotlinMember};
use crate::extensions::jvm::kotlin_types::{KotlinContext, Unsupported};
use crate::extensions::jvm::signature::{JvmType, MethodSignature};
use crate::extensions::model::IndexedModel;
use crate::extensions::surface::erase::erase;
use crate::extensions::surface::spelling::{spell, KotlinSpelling, Typed};
use crate::metadata::{ApiStatus, ModelMember};

const CONTINUATION: &str = "kotlin.coroutines.Continuation";
const RESERVED_NAMES: [&str; 52] = [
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
    "break",
    "case",
    "catch",
    "continue",
    "debugger",
    "do",
    "else",
    "enum",
    "export",
    "extends",
    "finally",
    "for",
    "if",
    "implements",
    "import",
    "instanceof",
    "private",
    "protected",
    "public",
    "static",
    "super",
    "switch",
    "throw",
    "try",
    "void",
    "while",
    "with",
    "yield",
    "await",
];
const RETIRED: [ApiStatus; 4] = [
    ApiStatus::Deprecated,
    ApiStatus::ScheduledForRemoval,
    ApiStatus::Obsolete,
    ApiStatus::Internal,
];

/// One method a generated class overrides.
#[derive(Debug)]
#[expect(
    clippy::struct_excessive_bools,
    reason = "independent facts of the model's member, as the TypeScript build keeps them"
)]
pub(crate) struct SurfaceMember<'m> {
    /// The JVM name without the suffix a value class adds: what the extension file and the wire call it.
    pub(crate) name: &'m str,
    /// What the override is declared as in Kotlin.
    pub(crate) source_name: &'m str,
    /// What Kotlin declares of it, for a member of a Kotlin type.
    pub(crate) declared: Option<&'m KotlinMember>,
    pub(crate) is_abstract: bool,
    pub(crate) is_suspend: bool,
    pub(crate) is_retired: bool,
    pub(crate) owner: &'m str,
    /// The Kotlin property this getter or setter is of.
    pub(crate) accessor: Option<Accessor<'m>>,
    /// The parameters as the JVM types them, type variables erased, a suspend method's continuation left out.
    pub(crate) parameters: Vec<JvmType>,
    /// What the model calls each parameter, when TypeScript and Kotlin can use the name; else `argN`.
    pub(crate) parameter_names: Vec<Cow<'m, str>>,
    pub(crate) nullable_parameters: Vec<bool>,
    pub(crate) result: JvmType,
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

/// One half of a Kotlin property.
#[derive(Debug, Clone, Copy)]
pub(crate) struct Accessor<'m> {
    pub(crate) property: &'m str,
    pub(crate) kind: DeclarationKind,
    pub(crate) is_mutable: bool,
}

/// The property a member reads or writes, when it is a Kotlin accessor.
pub(crate) fn accessor_of(member: &ModelMember) -> Option<Accessor<'_>> {
    let declared = member.kotlin.as_ref()?;
    (declared.kind != DeclarationKind::Function).then_some(Accessor {
        property: &declared.name,
        kind: declared.kind,
        is_mutable: declared.is_mutable,
    })
}

fn parameter_name(member: &ModelMember, index: usize) -> Cow<'_, str> {
    let is_receiver = index == 0
        && member
            .kotlin
            .as_ref()
            .is_some_and(|declared| declared.receiver.is_some());
    if is_receiver {
        return Cow::Borrowed("receiver");
    }
    let name = member
        .parameters
        .get(index)
        .and_then(|parameter| parameter.name.as_deref());
    usable_name(name).map_or_else(|| Cow::Owned(format!("arg{index}")), Cow::Borrowed)
}

/// Describes one member of the model for the generated class, from its signature read once, the type that declares
/// it, and what that type's variables stand for.
pub(crate) fn describe_member<'m>(
    model: &IndexedModel,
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
    // A Java suspend method's `Object` result says nothing about null, and a non-null answer fits either way.
    let is_unsaid = member.is_suspend && member.kotlin.is_none();
    let is_result_nullable = member.is_return_nullable == Some(true) && !is_unsaid;
    let typed = Typed {
        parameters,
        result,
        is_result_nullable,
    };
    let kotlin = spell(model, member, &signature.formals, typed, context)
        .map_err(|Unsupported(reason)| reason);
    let erased = |jvm_type: &JvmType| erase(jvm_type, &signature.formals, context.environment);
    let name = member
        .name
        .split_once('-')
        .map_or(member.name.as_str(), |(plain, _)| plain);
    let declared = member.kotlin.as_ref();
    SurfaceMember {
        name,
        source_name: declared.map_or(name, |declared| declared.name.as_str()),
        declared,
        is_abstract: member.is_abstract,
        is_suspend: member.is_suspend,
        is_retired: member
            .api_status
            .iter()
            .any(|status| RETIRED.contains(status)),
        owner,
        accessor: accessor_of(member),
        parameter_names: (0..parameters.len())
            .map(|index| parameter_name(member, index))
            .collect(),
        nullable_parameters: (0..parameters.len())
            .map(|index| member.is_parameter_nullable(index))
            .collect(),
        parameters: parameters.iter().map(erased).collect(),
        result: erased(result),
        is_result_nullable,
        kotlin,
    }
}
