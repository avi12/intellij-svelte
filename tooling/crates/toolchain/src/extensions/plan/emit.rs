//! The Kotlin class of one extension: it extends the base type and each method
//! it overrides forwards to Node under its wait policy. Everything is spelled
//! out by the metadata and the policy table; nothing here knows a point.

use crate::extensions::plan::methods::PlannedMethod;
use crate::extensions::policy::wait::Wait;
use crate::extensions::shape::is_out_parameter;
use crate::extensions::shape::kotlin::write_kotlin_reader;
use crate::extensions::text::kotlin::{kotlin_file, write_kotlin_string, KotlinFile};
use crate::javascript::value as javascript;

const KEYWORDS: [&str; 12] = [
    "in", "is", "as", "fun", "val", "var", "when", "object", "typeof", "null", "true", "false",
];
const IMPORTS: [&str; 3] = [
    "com.avi12.intellijsvelte.shims.ExtensionCall",
    "com.avi12.intellijsvelte.shims.ValueKind",
    "com.avi12.intellijsvelte.shims.Waiting",
];
/// The lines of the class around its members: the comment, the header and the closing brace.
const FRAME_LINES: usize = 6;
const INDENT: &str = "  ";
const BODY_INDENT: &str = "    ";

/// Everything the class is written from.
pub(crate) struct ExtensionClass<'c, 's, 'm> {
    /// The class name, in the generated package; also the file's name.
    pub(crate) class_name: &'c str,
    pub(crate) extension_id: &'c str,
    pub(crate) point_name: &'c str,
    /// The base type with its type arguments, as the supertype clause writes it.
    pub(crate) supertype: &'c str,
    /// Whether the base type is an interface; else the class extends it and calls its constructor.
    pub(crate) is_interface: bool,
    pub(crate) base_arguments: &'c [&'static str],
    pub(crate) methods: &'c [PlannedMethod<'s, 'm>],
    /// Members the catalog's adapters add, as source lines.
    pub(crate) extra_members: Vec<String>,
}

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

fn write_call(out: &mut String, extension_id: &str, method: &PlannedMethod<'_, '_>) {
    write_kotlin_string(out, extension_id);
    out.push_str(", ");
    write_kotlin_string(out, method.member.name);
    out.push_str(", listOf<Any?>(");
    for i_parameter in 0..method.member.parameters.len() {
        let is_later = i_parameter > 0;
        if is_later {
            out.push_str(", ");
        }
        let name = method
            .member
            .parameter_names
            .get(i_parameter)
            .map_or("", |name| name.as_ref());
        let is_out = method
            .member
            .parameters
            .get(i_parameter)
            .is_some_and(|jvm_type| is_out_parameter(jvm_type, name));
        if is_out {
            out.push_str("com.avi12.intellijsvelte.shims.ByHandle(");
        }
        out.push('p');
        out.push_str(&i_parameter.to_string());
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
    write_kotlin_reader(out, &method.shape);
    out.push_str(") ?: ");
    out.push_str(method.policy.default_answer.as_deref().unwrap_or("null"));
}

fn write_override(out: &mut String, extension_id: &str, method: &PlannedMethod<'_, '_>) {
    let PlannedMethod {
        member,
        kotlin,
        policy,
        constant,
        ..
    } = method;
    let constant = constant.as_deref().unwrap_or("null");
    let is_constant = policy.wait == Wait::Constant;
    if let Some(property) = &member.property_name {
        out.push_str(INDENT);
        out.push_str("override val ");
        out.push_str(property);
        out.push_str(": ");
        out.push_str(&kotlin.result);
        if is_constant {
            out.push_str(" = ");
            out.push_str(constant);
        } else {
            out.push('\n');
            out.push_str(BODY_INDENT);
            out.push_str("get() = ");
            write_answer(out, extension_id, method);
        }
        return;
    }
    out.push_str(INDENT);
    let is_suspend = policy.wait == Wait::Suspend;
    out.push_str(if is_suspend {
        "override suspend fun "
    } else {
        "override fun "
    });
    write_member_name(out, member.name);
    out.push('(');
    for (i_parameter, jvm_type) in kotlin.parameters.iter().enumerate() {
        let is_later = i_parameter > 0;
        if is_later {
            out.push_str(", ");
        }
        out.push('p');
        out.push_str(&i_parameter.to_string());
        out.push_str(": ");
        out.push_str(jvm_type);
    }
    out.push(')');
    let is_notify = policy.wait == Wait::Notify;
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
    out.push_str(": ");
    out.push_str(&kotlin.result);
    if is_constant {
        out.push_str(" = ");
        out.push_str(constant);
    } else {
        out.push_str(" =\n");
        out.push_str(BODY_INDENT);
        write_answer(out, extension_id, method);
    }
}

/// Writes the Kotlin class of an extension: the file for the host project.
pub(crate) fn render_extension_class(spec: ExtensionClass<'_, '_, '_>) -> KotlinFile {
    let ExtensionClass {
        class_name,
        extension_id,
        point_name,
        supertype,
        is_interface,
        base_arguments,
        methods,
        extra_members,
    } = spec;
    let base = if is_interface {
        supertype.to_owned()
    } else {
        format!("{supertype}({})", base_arguments.join(", "))
    };
    let mut declaration = Vec::with_capacity(methods.len() + extra_members.len() + FRAME_LINES);
    declaration.push("/**".to_owned());
    declaration.push(format!(" * The extension {extension_id} of {point_name}: each method forwards to the plugin's app."));
    declaration.push(
        " * Generated from an extension entrypoint by intellij-svelte; do not edit.".to_owned(),
    );
    declaration.push(" */".to_owned());
    declaration.push(format!("class {class_name} : {base} {{"));
    let mut buffer = String::new();
    for method in methods {
        buffer.clear();
        write_override(&mut buffer, extension_id, method);
        declaration.push(buffer.clone());
    }
    declaration.extend(extra_members);
    declaration.push("}".to_owned());
    kotlin_file(class_name, &IMPORTS, &declaration)
}
