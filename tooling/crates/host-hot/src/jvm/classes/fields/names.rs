//! The names the rewrite and the host's runtime (`host/src/hot`) agree on.

/// Its fields are never rewritten: what holds the state cannot keep its own in itself.
pub(super) const RUNTIME_PACKAGE: &str = "com/avi12/intellijsvelte/dev/hot/";
pub(super) const SLOT_CLASS: &str = "com/avi12/intellijsvelte/dev/hot/HotSlot";
pub(super) const SLOT_DESCRIPTOR: &str = "Lcom/avi12/intellijsvelte/dev/hot/HotSlot;";
pub(super) const STATE_DESCRIPTOR: &str = "Lcom/avi12/intellijsvelte/dev/hot/HotState;";
/// The bootstrap methods of what moved out of its class.
pub(super) const METHOD_CLASS: &str = "com/avi12/intellijsvelte/dev/hot/HotMethod";
/// What gives the objects that live the statements a constructor gained.
pub(super) const GROUPS_CLASS: &str = "com/avi12/intellijsvelte/dev/hot/HotGroups";
/// What keeps track of the objects that live.
pub(super) const INSTANCES_CLASS: &str = "com/avi12/intellijsvelte/dev/hot/HotInstances";
/// What makes the object of a constructor the running class has no slot for.
pub(super) const CONSTRUCTORS_CLASS: &str = "com/avi12/intellijsvelte/dev/hot/HotConstructors";
/// What appends the constants a build added to an enum.
pub(super) const ENUM_CLASS: &str = "com/avi12/intellijsvelte/dev/hot/HotEnum";
/// The source names, in the runtime's package, of what defines a moved body or makes its object.
const BOOTSTRAP_NAMES: [&str; 3] = ["HotMethod", "Dispatch", "HotConstructors"];

/// Whether `class` is part of reaching a moved method, so that one moved out of it would need
/// itself to be reached. The rest of the runtime moves its methods as the plugin's classes do.
pub(super) fn is_bootstrap(class: &str) -> bool {
    class.strip_prefix(RUNTIME_PACKAGE).is_some_and(|simple| {
        let outer = simple.split_once('$').map_or(simple, |(outer, _)| outer);
        BOOTSTRAP_NAMES.contains(&outer.strip_suffix("Kt").unwrap_or(outer))
    })
}

/// The class attribute listing the statements that moved, which the JVM ignores.
pub(super) const GROUPS_ATTRIBUTE: &str = "IntellijSvelteHotGroups";
/// The one field a rewritten class holds its state in.
pub(in crate::jvm::classes) const STATE_FIELD: &str = "$$hot";
/// The class attribute listing the fields the sources declare, which the JVM ignores.
pub(super) const FIELDS_ATTRIBUTE: &str = "IntellijSvelteHotFields";
/// In the name of every class the rewrite writes.
pub(in crate::jvm::classes) const GENERATED_MARK: &str = "$$hot$";

const FNV_BASIS: u32 = 0x811c_9dc5;
const FNV_PRIME: u32 = 0x0100_0193;

/// The class that reads and writes one field. Its type is part of the name: a retyped field is a
/// new one, and no generated class ever changes shape.
pub(super) fn accessor(owner: &str, field: &str, descriptor: &str) -> String {
    format!("{owner}{GENERATED_MARK}{field}${:08x}", hash(descriptor))
}

/// The class that appends the added constants of `owner` to its values.
pub(super) fn join(owner: &str) -> String {
    format!("{owner}{GENERATED_MARK}constants")
}

/// The class that reads one added constant of an enum.
pub(super) fn constant(owner: &str, name: &str) -> String {
    format!("{owner}{GENERATED_MARK}c${name}")
}

/// The `when` tables of a class as they are over enums that grew, by what they hold.
pub(super) fn tables(owner: &str, hash: u64) -> String {
    format!("{owner}{GENERATED_MARK}w${hash:016x}")
}

/// The class that runs one statement a constructor gained, by what the statement says.
pub(super) fn group(owner: &str, hash: u64) -> String {
    format!("{owner}{GENERATED_MARK}g${hash:016x}")
}

/// The class that brings the objects of `owner` up to date with its groups.
pub(super) fn group_check(owner: &str) -> String {
    format!("{owner}{GENERATED_MARK}check")
}

/// The class the objects of `owner` are born and woken through.
pub(super) fn life(owner: &str) -> String {
    format!("{owner}{GENERATED_MARK}life")
}

/// The class that holds what the private getter of a delegated property did.
pub(super) fn delegate_getter(owner: &str, getter: &str, returned: &str) -> String {
    format!("{owner}{GENERATED_MARK}get${getter}${:08x}", hash(returned))
}

/// The class that runs a method the running classes have no slot for: `kind` is `m` for one body,
/// `v` for a dispatch.
pub(super) fn moved(owner: &str, kind: char, method: &str, descriptor: &str) -> String {
    format!(
        "{owner}{GENERATED_MARK}{kind}${method}${:08x}",
        hash(descriptor)
    )
}

/// The class through which a moved body reaches what only its owner may.
pub(super) fn bridge(owner: &str, kind: &str, member: &str, descriptor: &str) -> String {
    let member = member.trim_matches(['<', '>']);
    format!(
        "{owner}{GENERATED_MARK}{kind}${member}${:08x}",
        hash(descriptor)
    )
}

/// FNV-1a: stable from one run to the next, which the names must be.
fn hash(text: &str) -> u32 {
    text.bytes().fold(FNV_BASIS, |found, byte| {
        (found ^ u32::from(byte)).wrapping_mul(FNV_PRIME)
    })
}
