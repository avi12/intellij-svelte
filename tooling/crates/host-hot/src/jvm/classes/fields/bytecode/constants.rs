//! The field list of a class that runs, which a redefinition may not change, not even its order.
//! The compiler writes a compile-time constant's value into every use, so such a field is only its
//! declaration: a redefined class keeps the ones it runs with, whatever the sources declare now.

use crate::jvm::classes::fields::bytecode::class_file::{Attribute, ClassFile, Item};
use crate::jvm::classes::parse::ACC_STATIC;

const CONSTANT_VALUE: &str = "ConstantValue";

fn is_constant(class: &ClassFile, field: &Item) -> bool {
    let is_static = field.access & ACC_STATIC != 0;
    is_static && class.attribute(&field.attributes, CONSTANT_VALUE).is_some()
}

/// What the class file lists of its fields, by index into its pool.
fn listed(class: &ClassFile) -> Vec<(u16, u16, u16)> {
    class
        .fields
        .iter()
        .map(|field| (field.access, field.name, field.descriptor))
        .collect()
}

/// A constant of `running`, written with the pool of `class`.
fn copied(class: &mut ClassFile, running: &ClassFile, field: &Item) -> Option<Item> {
    let (name, descriptor) = running.signature(field)?;
    let value = running.attribute(&field.attributes, CONSTANT_VALUE)?;
    let index = u16::from_be_bytes(value.body.as_slice().try_into().ok()?);
    let index = class.pool.add_copy(&running.pool, index)?;
    Some(Item {
        access: field.access,
        name: class.pool.add_text(name)?,
        descriptor: class.pool.add_text(descriptor)?,
        attributes: vec![Attribute {
            name: class.pool.add_text(CONSTANT_VALUE)?,
            body: index.to_be_bytes().to_vec(),
        }],
    })
}

/// Gives `class` the fields in the order `running` declares them, which redefinition compares, with
/// the constants of `running` and no other; answers whether its fields changed. A constant the
/// build still has keeps the value the build gives it.
pub(in crate::jvm::classes::fields) fn keep_running(
    class: &mut ClassFile,
    running: &ClassFile,
) -> bool {
    let before = listed(class);
    let mut built = std::mem::take(&mut class.fields);
    for field in &running.fields {
        let signature = running.signature(field);
        let found = built
            .iter()
            .position(|item| class.signature(item) == signature);
        let was_constant = is_constant(running, field);
        let kept = match found.map(|index| built.remove(index)) {
            Some(item) if was_constant && is_constant(class, &item) => Some(Item {
                access: field.access,
                ..item
            }),
            Some(item) => Some(item),
            None if was_constant => copied(class, running, field),
            None => None,
        };
        class.fields.extend(kept);
    }
    // What is left is new: a constant is only its declaration, which a running class cannot gain
    built.retain(|item| !is_constant(class, item));
    class.fields.extend(built);
    listed(class) != before
}

/// Who may see a member: public, private and protected.
const VISIBILITY: u16 = 0x0001 | 0x0002 | 0x0004;

/// The visibility the running class gives each member of `items`, for those that differ.
fn visibilities(
    class: &ClassFile,
    items: &[Item],
    running: &ClassFile,
    before: &[Item],
) -> Vec<(usize, u16)> {
    items
        .iter()
        .enumerate()
        .filter_map(|(index, item)| {
            let signature = class.signature(item)?;
            let old = before
                .iter()
                .find(|found| running.signature(found) == Some(signature))?;
            let is_other = (old.access ^ item.access) & VISIBILITY != 0;
            is_other.then_some((
                index,
                (item.access & !VISIBILITY) | (old.access & VISIBILITY),
            ))
        })
        .collect()
}

/// Gives each member of `class` the visibility `running` has it with, which redefinition
/// compares. The JVM checks it only when a call or a read is linked, and every use of the build is
/// swapped in with the member. Answers whether a member changed.
pub(in crate::jvm::classes::fields) fn keep_visibility(
    class: &mut ClassFile,
    running: &ClassFile,
) -> bool {
    let methods = visibilities(class, &class.methods, running, &running.methods);
    let fields = visibilities(class, &class.fields, running, &running.fields);
    let is_changed = !methods.is_empty() || !fields.is_empty();
    for (index, access) in methods {
        if let Some(item) = class.methods.get_mut(index) {
            item.access = access;
        }
    }
    for (index, access) in fields {
        if let Some(item) = class.fields.get_mut(index) {
            item.access = access;
        }
    }
    is_changed
}
