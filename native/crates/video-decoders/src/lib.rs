//! The OS video decoders behind `video_frames::FrameDecoder`: Media Foundation on Windows, an
//! `ffmpeg` on the PATH elsewhere. Nothing is bundled, and no Node binding lives here, so any
//! addon (or none) can use them. [`OsDecoder`] is the one for the platform being built.

#[cfg(windows)]
mod windows;
#[cfg(windows)]
pub use windows::OsDecoder;

#[cfg(not(windows))]
mod ffmpeg;
#[cfg(not(windows))]
pub use ffmpeg::OsDecoder;

#[cfg(windows)]
pub mod media_foundation;
pub mod pixels;
