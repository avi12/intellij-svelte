//! How one dev process hands over to the next. A supervisor asks a program to go by ending its
//! input, and [`rebuild`] has cargo write a program anew while it runs ([`rebuild_if_changed`]
//! only when its inputs changed). Nothing here names one program, so any dev loop that replaces
//! itself can use it.

use std::io::Read;

pub use crate::rebuild::{rebuild, rebuild_if_changed};

mod rebuild;

/// Tells a supervised dev loop that the end of its input asks it to hand over.
pub const SUPERVISED_FLAG: &str = "--supervised";
/// Tells a replacement that what its predecessor started is still there.
pub const ADOPT_FLAG: &str = "--adopt";

/// Runs `then`, on a thread of its own, once `input` ends.
///
/// ```no_run
/// handover::on_input_end(std::io::stdin(), || println!("asked to go"));
/// ```
pub fn on_input_end(mut input: impl Read + Send + 'static, then: impl FnOnce() + Send + 'static) {
    std::thread::spawn(move || {
        let mut buffer = [0; 64];
        // Nothing is ever written: only the end counts, and a failed read ends it too
        while input.read(&mut buffer).is_ok_and(|count| count > 0) {}
        then();
    });
}
