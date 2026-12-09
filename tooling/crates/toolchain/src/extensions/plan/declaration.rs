//! The Kotlin of one override: a function, or a property with the accessors the extension gives.

use crate::extensions::jvm::declared::DeclarationKind;
use crate::extensions::plan::answer::Conversion;
use crate::extensions::plan::methods::PlannedMethod;
use crate::extensions::policy::wait::Wait;
use crate::extensions::shape::is_out_parameter;
use crate::extensions::shape::kotlin::write_kotlin_reader;
use crate::extensions::text::kotlin::write_kotlin_string;
use crate::javascript::value as javascript;

const KEYWORDS: [&str; 12] = [
    "in", "is", "as", "fun", "val", "var", "when", "object", "typeof", "null", "true", "false",
];
const NOTHING: &str = "kotlin.Nothing";
const INDENT: &str = "  ";
const BODY_INDENT: &str = "    ";
const SETTER_INDENT: &str = "      ";

fn write_member_name(out: &mut String, name: &str) {
    if KEYWORDS.contains(&name) {
        out.push('`');
        out.push_str(name);
        out.push('`');
    } else {
        out.push_str(name);
    }
}

fn write_waiting(out: &mut String, method: &PlannedMethod<'_, '_>) {
    let policy = &method.policy;
    let call = match policy.wait {
        Wait::Cached => {
            out.push_str("Waiting.cached()");
            return;
        }
        Wait::EdtBounded => "Waiting.edtBounded(",
        _ => "Waiting.cancellable(",
    };
    out.push_str(call);
    javascript::write_number(out, policy.timeout_ms);
    out.push(')');
}

/// What the call sends for the parameter at the index.
fn write_argument(out: &mut String, method: &PlannedMethod<'_, '_>, index: usize) {
    let is_receiver = index == 0 && method.kotlin.has_receiver;
    if is_receiver {
        out.push_str("this@");
        out.push_str(method.member.source_name);
        return;
    }
    if let Some(Some(unwrapped)) = method.kotlin.unwrapped.get(index) {
        out.push_str(unwrapped);
        return;
    }
    out.push('p');
    out.push_str(&index.to_string());
}

fn write_call(out: &mut String, extension_id: &str, method: &PlannedMethod<'_, '_>) {
    write_kotlin_string(out, extension_id);
    out.push_str(", ");
    write_kotlin_string(out, method.member.name);
    out.push_str(", listOf<Any?>(");
    for (i_parameter, jvm_type) in method.member.parameters.iter().enumerate() {
        let is_later = i_parameter > 0;
        if is_later {
            out.push_str(", ");
        }
        let name = method
            .member
            .parameter_names
            .get(i_parameter)
            .map_or("", |name| name.as_ref());
        let is_out = is_out_parameter(jvm_type, name);
        if is_out {
            out.push_str("com.avi12.intellijsvelte.shims.ByHandle(");
        }
        write_argument(out, method, i_parameter);
        if is_out {
            out.push(')');
        }
    }
    out.push(')');
}

fn write_answer(out: &mut String, extension_id: &str, method: &PlannedMethod<'_, '_>) {
    let is_suspend = method.policy.wait == Wait::Suspend;
    out.push_str(if is_suspend {
        "ExtensionCall.suspending("
    } else {
        "ExtensionCall.ask("
    });
    write_call(out, extension_id, method);
    out.push_str(", ");
    if !is_suspend {
        write_waiting(out, method);
        out.push_str(", ");
    }
    // A method that never returns hands the call over and then fails, as no answer could stand for its result
    let is_never = method.kotlin.result == NOTHING;
    if is_never {
        out.push_str("ValueKind.UNIT).let { ExtensionCall.unanswered() }");
        return;
    }
    if matches!(method.conversion, Some(Conversion::Cast(_))) {
        out.push_str("ValueKind.jvm<Any>()");
    } else {
        write_kotlin_reader(out, &method.shape);
    }
    out.push(')');
    if let Some(conversion) = &method.conversion {
        out.push_str(&conversion.suffix());
    }
    out.push_str(" ?: ");
    out.push_str(method.policy.default_answer.as_deref().unwrap_or("null"));
}

fn write_type_parameters(out: &mut String, method: &PlannedMethod<'_, '_>) {
    if method.kotlin.type_parameters.is_empty() {
        return;
    }
    out.push('<');
    out.push_str(&method.kotlin.type_parameters.join(", "));
    out.push_str("> ");
}

fn write_receiver(out: &mut String, method: &PlannedMethod<'_, '_>) {
    let receiver = method
        .kotlin
        .parameters
        .first()
        .filter(|_| method.kotlin.has_receiver);
    if let Some(receiver) = receiver {
        let is_compound = receiver.contains("->");
        if is_compound {
            out.push('(');
        }
        out.push_str(receiver);
        if is_compound {
            out.push(')');
        }
        out.push('.');
    }
}

fn write_function(out: &mut String, extension_id: &str, method: &PlannedMethod<'_, '_>) {
    let PlannedMethod {
        member,
        kotlin,
        policy,
        constant,
        ..
    } = method;
    out.push_str(INDENT);
    let is_suspend = member.is_suspend;
    out.push_str(if is_suspend {
        "override suspend fun "
    } else {
        "override fun "
    });
    write_type_parameters(out, method);
    write_receiver(out, method);
    write_member_name(out, member.source_name);
    out.push('(');
    let skipped = usize::from(kotlin.has_receiver);
    for (index, jvm_type) in kotlin.parameters.iter().enumerate().skip(skipped) {
        let is_later = index > skipped;
        if is_later {
            out.push_str(", ");
        }
        out.push('p');
        out.push_str(&index.to_string());
        out.push_str(": ");
        out.push_str(jvm_type);
    }
    out.push(')');
    let is_notify = policy.wait == Wait::Notify;
    if !is_notify {
        out.push_str(": ");
        out.push_str(&kotlin.result);
    }
    if !kotlin.constraints.is_empty() {
        out.push_str(" where ");
        out.push_str(&kotlin.constraints.join(", "));
    }
    if is_notify {
        out.push_str(" {\n");
        out.push_str(BODY_INDENT);
        out.push_str("ExtensionCall.tell(");
        write_call(out, extension_id, method);
        out.push_str(")\n");
        out.push_str(INDENT);
        out.push('}');
        return;
    }
    let is_constant = policy.wait == Wait::Constant;
    if is_constant {
        out.push_str(" = ");
        out.push_str(constant.as_deref().unwrap_or("null"));
    } else {
        out.push_str(" =\n");
        out.push_str(BODY_INDENT);
        write_answer(out, extension_id, method);
    }
}

/// The accessors of one property that the class overrides.
struct Property<'p, 's, 'm> {
    name: &'m str,
    is_mutable: bool,
    getter: Option<&'p PlannedMethod<'s, 'm>>,
    setter: Option<&'p PlannedMethod<'s, 'm>>,
}

fn write_getter(out: &mut String, extension_id: &str, property: &Property<'_, '_, '_>) {
    out.push_str(BODY_INDENT);
    out.push_str("get() = ");
    match property.getter {
        Some(getter) if getter.policy.wait == Wait::Constant => {
            out.push_str(getter.constant.as_deref().unwrap_or("null"));
        }
        Some(getter) => write_answer(out, extension_id, getter),
        None => {
            out.push_str("super.");
            write_member_name(out, property.name);
        }
    }
}

fn write_setter(out: &mut String, extension_id: &str, property: &Property<'_, '_, '_>) {
    out.push('\n');
    out.push_str(BODY_INDENT);
    let Some(setter) = property.setter else {
        let is_abstract = property
            .getter
            .is_some_and(|getter| getter.member.is_abstract);
        if is_abstract {
            out.push_str("set(value) = Unit");
            return;
        }
        out.push_str("set(value) {\n");
        out.push_str(SETTER_INDENT);
        out.push_str("super.");
        write_member_name(out, property.name);
        out.push_str(" = value\n");
        out.push_str(BODY_INDENT);
        out.push('}');
        return;
    };
    out.push_str("set(value) {\n");
    out.push_str(SETTER_INDENT);
    out.push_str("ExtensionCall.tell(");
    write_kotlin_string(out, extension_id);
    out.push_str(", ");
    write_kotlin_string(out, setter.member.name);
    out.push_str(", listOf<Any?>(value))\n");
    out.push_str(BODY_INDENT);
    out.push('}');
}

fn write_property(out: &mut String, extension_id: &str, property: &Property<'_, '_, '_>) {
    let Some(either) = property.getter.or(property.setter) else {
        return;
    };
    let value_type = property.getter.map_or_else(
        || either.kotlin.parameters.last(),
        |getter| Some(&getter.kotlin.result),
    );
    out.push_str(INDENT);
    out.push_str(if property.is_mutable {
        "override var "
    } else {
        "override val "
    });
    write_type_parameters(out, either);
    write_receiver(out, either);
    write_member_name(out, property.name);
    out.push_str(": ");
    out.push_str(value_type.map_or("Any?", String::as_str));
    let is_plain_constant =
        !property.is_mutable && either.policy.wait == Wait::Constant && !either.kotlin.has_receiver;
    if is_plain_constant {
        out.push_str(" = ");
        out.push_str(either.constant.as_deref().unwrap_or("null"));
        return;
    }
    out.push('\n');
    write_getter(out, extension_id, property);
    if property.is_mutable {
        write_setter(out, extension_id, property);
    }
}

fn accessor_of<'p, 's, 'm>(
    methods: &'p [PlannedMethod<'s, 'm>],
    name: &str,
    kind: DeclarationKind,
) -> Option<&'p PlannedMethod<'s, 'm>> {
    methods.iter().find(|method| {
        method
            .member
            .accessor
            .is_some_and(|accessor| accessor.property == name && accessor.kind == kind)
    })
}

/// Appends the override a method is part of; nothing for a setter written with its getter.
pub(crate) fn write_override(
    out: &mut String,
    extension_id: &str,
    method: &PlannedMethod<'_, '_>,
    methods: &[PlannedMethod<'_, '_>],
) {
    let Some(accessor) = method.member.accessor else {
        write_function(out, extension_id, method);
        return;
    };
    let getter = accessor_of(methods, accessor.property, DeclarationKind::Getter);
    let is_setter = accessor.kind == DeclarationKind::Setter;
    let is_written_with_getter = is_setter && getter.is_some();
    if is_written_with_getter {
        return;
    }
    let property = Property {
        name: accessor.property,
        is_mutable: accessor.is_mutable || is_setter,
        getter,
        setter: accessor_of(methods, accessor.property, DeclarationKind::Setter),
    };
    write_property(out, extension_id, &property);
}
