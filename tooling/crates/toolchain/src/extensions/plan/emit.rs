//! The Kotlin class of one extension: it extends the base type and each method
//! it overrides forwards to Node under its wait policy. Everything is spelled
//! out by the metadata and the policy table; nothing here knows a point.

use crate::extensions::plan::awareness::Awareness;
use crate::extensions::plan::declaration::write_override;
use crate::extensions::plan::methods::PlannedMethod;
use crate::extensions::surface::DUMB_AWARE;
use crate::extensions::text::kotlin::{kotlin_file, KotlinFile};

const IMPORTS: [&str; 3] = [
    "com.avi12.intellijsvelte.shims.ExtensionCall",
    "com.avi12.intellijsvelte.shims.ValueKind",
    "com.avi12.intellijsvelte.shims.Waiting",
];
/// The lines of the class around its members: the comment, the header and the closing brace.
const FRAME_LINES: usize = 6;
/// What lets a class name Kotlin `internal` declarations, which compile to public ones.
const INTERNAL_ACCESS: &str = "@file:Suppress(\"INVISIBLE_REFERENCE\", \"INVISIBLE_MEMBER\")";

/// Everything the class is written from.
pub(crate) struct ExtensionClass<'c, 's, 'm> {
    /// The class name, in the generated package; also the file's name.
    pub(crate) class_name: &'c str,
    pub(crate) extension_id: &'c str,
    pub(crate) point_name: &'c str,
    /// The base type with its type arguments, as the supertype clause writes it.
    pub(crate) supertype: &'c str,
    /// The class's own type parameters and their bounds.
    pub(crate) type_parameters: &'c [String],
    pub(crate) constraints: &'c [String],
    /// Whether the base type is an interface; else the class extends it and calls its constructor.
    pub(crate) is_interface: bool,
    pub(crate) base_arguments: &'c [&'static str],
    pub(crate) methods: &'c [PlannedMethod<'s, 'm>],
    /// Members the catalog's adapters add, as source lines.
    pub(crate) extra_members: Vec<String>,
    /// Whether the class names a Kotlin `internal` declaration.
    pub(crate) is_using_internal: bool,
    /// Whether the class names the marker of what works in a project that has no index.
    pub(crate) awareness: Awareness,
}

/// Writes the Kotlin class of an extension: the file for the host project.
pub(crate) fn render_extension_class(spec: ExtensionClass<'_, '_, '_>) -> KotlinFile {
    let ExtensionClass {
        class_name,
        extension_id,
        point_name,
        supertype,
        type_parameters,
        constraints,
        is_interface,
        base_arguments,
        methods,
        extra_members,
        is_using_internal,
        awareness,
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
    let visibility = if is_using_internal { "internal " } else { "" };
    let generics = if type_parameters.is_empty() {
        String::new()
    } else {
        format!("<{}>", type_parameters.join(", "))
    };
    let bounds = if constraints.is_empty() {
        String::new()
    } else {
        format!(" where {}", constraints.join(", "))
    };
    // The marker has no members, so any base type can be extended along with it
    let is_marked = awareness == Awareness::Marked;
    let marker = if is_marked {
        format!(", {DUMB_AWARE}")
    } else {
        String::new()
    };
    declaration.push(format!(
        "{visibility}class {class_name}{generics} : {base}{marker}{bounds} {{"
    ));
    let mut buffer = String::new();
    for method in methods {
        buffer.clear();
        write_override(&mut buffer, extension_id, method, methods);
        if !buffer.is_empty() {
            declaration.push(buffer.clone());
        }
    }
    declaration.extend(extra_members);
    declaration.push("}".to_owned());
    let mut file = kotlin_file(class_name, &IMPORTS, &declaration);
    if is_using_internal {
        file.text = format!("{INTERNAL_ACCESS}\n\n{}", file.text);
    }
    file
}
