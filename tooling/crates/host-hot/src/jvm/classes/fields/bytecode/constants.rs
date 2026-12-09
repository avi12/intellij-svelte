//! A compile-time constant added to a class that runs: the compiler writes its value into every
//! use, so the field itself is only its declaration, which a running class cannot gain.

use std::collections::BTreeSet;

use crate::jvm::classes::fields::bytecode::class_file::ClassFile;
use crate::jvm::classes::parse::ACC_STATIC;

/// Leaves out of `class` the constants `running` does not declare; answers whether there were any.
pub(in crate::jvm::classes::fields) fn leave_out_added(
    class: &mut ClassFile,
    running: &ClassFile,
) -> bool {
    let declared: BTreeSet<(&str, &str)> = running
        .fields
        .iter()
        .filter_map(|field| running.signature(field))
        .collect();
    let kept: Vec<bool> = class
        .fields
        .iter()
        .map(|field| {
            let is_constant = field.access & ACC_STATIC != 0
                && class
                    .attribute(&field.attributes, "ConstantValue")
                    .is_some();
            let is_added = class
                .signature(field)
                .is_some_and(|found| !declared.contains(&found));
            !(is_constant && is_added)
        })
        .collect();
    let is_changed = kept.contains(&false);
    let mut kept = kept.into_iter();
    class.fields.retain(|_| kept.next().unwrap_or(true));
    is_changed
}
