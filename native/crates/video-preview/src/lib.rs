//! What an addon binds to preview videos: [`thumbnail`] and the plain data and errors around it.
//! The OS decoder (`video-decoders`), the sniff and the bounded cache (`video-frames`) sit behind
//! one process-wide instance, so every binding in a process shares a cache. Nothing here knows
//! Node: an addon turns a [`Thumbnail`] into its own object and a [`Failure`] into its own error,
//! and runs [`thumbnail`] off its editor thread, because it blocks.

mod failure;
mod thumbnail;

pub use failure::{Failure, FailureKind};
pub use thumbnail::{thumbnail, Thumbnail};
