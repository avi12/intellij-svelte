//! The class initializer of a class that runs. The JVM never runs it again, and a redefinition may
//! neither add one nor take one away, so a class keeps the initializer it runs with: a static
//! field added later is given its value by the rewrite's accessor, from the statement the build put
//! here.

use crate::jvm::classes::fields::bytecode::class_file::{Attribute, ClassFile, Item};
use crate::jvm::classes::fields::bytecode::instructions::{opcodes, Code};

const INITIALIZER: &str = "<clinit>";
const STATIC: u16 = 0x0008;

fn has_initializer(class: &ClassFile) -> bool {
    class.methods.iter().any(|method| {
        class
            .signature(method)
            .is_some_and(|found| found.0 == INITIALIZER)
    })
}

/// An initializer that does nothing, for a class whose sources no longer have one.
fn empty(class: &mut ClassFile) -> Option<Item> {
    let code = Code {
        max_stack: 0,
        max_locals: 0,
        bytes: vec![opcodes::RETURN],
        handlers: Vec::new(),
        attributes: Vec::new(),
    };
    let attribute = Attribute {
        name: class.pool.add_text("Code")?,
        body: code.write()?,
    };
    Some(Item {
        access: STATIC,
        name: class.pool.add_text(INITIALIZER)?,
        descriptor: class.pool.add_text("()V")?,
        attributes: vec![attribute],
    })
}

/// Gives `class` the initializer `running` has, or none when it has none; answers whether it
/// changed.
pub(super) fn match_running(class: &mut ClassFile, running: &ClassFile) -> bool {
    let (is_built, is_running) = (has_initializer(class), has_initializer(running));
    let is_added = is_built && !is_running;
    let is_dropped = is_running && !is_built;
    if is_added {
        let methods: Vec<Item> = class
            .methods
            .iter()
            .filter(|method| {
                class
                    .signature(method)
                    .is_none_or(|found| found.0 != INITIALIZER)
            })
            .cloned()
            .collect();
        class.methods = methods;
        return true;
    }
    if is_dropped {
        let Some(item) = empty(class) else {
            return false;
        };
        class.methods.push(item);
        return true;
    }
    false
}
