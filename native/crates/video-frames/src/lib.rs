//! Video thumbnails for the editor's previews.
//!
//! A [`FrameDecoder`] (the OS decoder, reached by the addon that ships it) gives the picture at a
//! time and what it knows of the file; [`Previews`] sniffs the file first (a name is never
//! trusted), caps what a decoder may produce, shrinks the frame, encodes a PNG and keeps the result
//! in a bounded cache keyed by path, modification time, size, time and edge. Decoding never holds
//! the cache's lock, so a slow file does not stall the others.

mod cache;
mod decoder;
mod error;
mod previews;

pub use decoder::{DecodedFrame, FrameDecoder, FrameRequest, RawFrame, VideoInfo};
pub use error::PreviewError;
pub use previews::{Preview, Previews};

#[cfg(test)]
mod tests;
