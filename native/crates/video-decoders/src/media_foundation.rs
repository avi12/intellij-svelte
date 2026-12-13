//! Media Foundation's lifetime on one thread, shared by the video decoder and the camera of `devices-addon`.

use windows::Win32::Media::MediaFoundation::{
    MFShutdown, MFStartup, MFSTARTUP_FULL, MF_SOURCE_READER_FIRST_VIDEO_STREAM, MF_VERSION,
};
use windows::Win32::System::Com::{CoInitializeEx, CoUninitialize, COINIT_MULTITHREADED};

/// The index Media Foundation gives the first video stream of a source reader.
pub fn video_stream() -> u32 {
    u32::from_ne_bytes(MF_SOURCE_READER_FIRST_VIDEO_STREAM.0.to_ne_bytes())
}

/// Keeps Media Foundation and COM up on the thread that made it, and shuts them down after.
pub struct Session;

impl Session {
    /// Starts COM and Media Foundation on this thread.
    pub fn start() -> windows::core::Result<Self> {
        // SAFETY: called once per thread and balanced by `Drop`; the thread owns every object made after it.
        unsafe {
            CoInitializeEx(None, COINIT_MULTITHREADED).ok()?;
            if let Err(error) = MFStartup(MF_VERSION, MFSTARTUP_FULL) {
                CoUninitialize();
                return Err(error);
            }
        }
        Ok(Self)
    }
}

impl Drop for Session {
    fn drop(&mut self) {
        // SAFETY: pairs the calls of `start` on the same thread; the objects made since are dropped before it.
        unsafe {
            drop(MFShutdown());
            CoUninitialize();
        }
    }
}
