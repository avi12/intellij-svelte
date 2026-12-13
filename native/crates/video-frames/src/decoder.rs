//! What an OS decoder gives and is asked for.

use std::path::Path;

/// A picture as 8-bit red, green, blue, alpha, top row first.
#[derive(Clone, Debug)]
pub struct RawFrame {
    /// Pixels across.
    pub width: u32,
    /// Pixels down.
    pub height: u32,
    /// `width * height * 4` bytes.
    pub rgba: Vec<u8>,
}

/// What the decoder knows of the file; each part is absent when the OS does not say.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct VideoInfo {
    /// Pixels across the video.
    pub width: u32,
    /// Pixels down the video.
    pub height: u32,
    /// How long it plays, in milliseconds.
    pub duration_millis: Option<u64>,
    /// The codec, such as `H.264`.
    pub codec: Option<String>,
}

/// A frame and the file's facts.
#[derive(Clone, Debug)]
pub struct DecodedFrame {
    /// The picture at (or just after) the asked time.
    pub frame: RawFrame,
    /// The file's size, length and codec.
    pub info: VideoInfo,
}

/// Which picture to decode.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct FrameRequest {
    /// The time of the picture, in milliseconds from the start.
    pub at_millis: u64,
}

/// An OS decoder. It runs on a worker thread, never the editor's, and may take a while.
pub trait FrameDecoder: Send + Sync {
    /// Decodes the picture at the requested time.
    ///
    /// An `Err` is the reason in a sentence a plugin author can act on (no codec installed, a
    /// damaged file); it is shown after the file's name.
    fn decode(&self, path: &Path, request: FrameRequest) -> Result<DecodedFrame, String>;
}
