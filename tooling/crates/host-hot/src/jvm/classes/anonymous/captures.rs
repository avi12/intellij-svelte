//! What a lambda or suspend function holds: what it captures, and what it keeps while suspended.
//! The code that makes one declares those as fields, so an edit changes them freely, and no living
//! object of the old set could be given the new one: such a class comes under a new number, with
//! the code that makes it, and the objects that live keep the class they have.

use std::collections::BTreeSet;

use crate::jvm::classes::parse::Class;

const SUSPENDING_PARENTS: &str = "kotlin/coroutines/jvm/internal/";
const LAMBDA_PARENT: &str = "kotlin/jvm/internal/Lambda";

/// The compiler's name for a captured variable, or for the instance a class is made in.
fn is_capture(name: &str) -> bool {
    name.starts_with('$') || name.starts_with("this$")
}

fn is_function(class: &Class) -> bool {
    class
        .shape
        .parent
        .as_deref()
        .is_some_and(|parent| parent == LAMBDA_PARENT || parent.starts_with(SUSPENDING_PARENTS))
}

fn fields(members: &BTreeSet<(String, String)>) -> impl Iterator<Item = &(String, String)> + Clone {
    members
        .iter()
        .filter(|(_, descriptor)| !descriptor.starts_with('('))
}

/// Whether `built` holds other things than `running`, both given as their members, and is a class
/// the compiler made for a function: one of Kotlin's, or one that holds nothing but captures.
pub(super) fn is_recaptured(
    built: &Class,
    running_members: &BTreeSet<(String, String)>,
    built_members: &BTreeSet<(String, String)>,
) -> bool {
    let (old, new) = (fields(running_members), fields(built_members));
    let is_same = old.clone().eq(new.clone());
    if is_same {
        return false;
    }
    is_function(built) || old.chain(new).all(|(name, _)| is_capture(name))
}
