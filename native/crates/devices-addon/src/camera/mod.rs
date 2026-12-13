//! Cameras, for the web's `navigator.mediaDevices.getUserMedia({ video })`: Media Foundation on
//! Windows. macOS and Linux answer `NotSupportedError` (no backend is written for them yet).
//! Pictures are pulled, not pushed: `next_frame` waits for one newer than the last it gave, and
//! the capture thread keeps only the newest, so JavaScript never queues frames.
pub(crate) mod frame;
pub mod jpeg;
#[cfg(windows)]
mod windows;
#[cfg(windows)]
use windows as platform;

#[cfg(not(windows))]
mod unsupported;
#[cfg(not(windows))]
use unsupported as platform;

use std::sync::Arc;

use napi::bindgen_prelude::{Object, Uint8Array};
use napi::{Env, Result};
use napi_derive::napi;

use self::frame::{End, Mailbox, Wait};
use crate::background::run;
use crate::error::{closed, ErrorName};

/// A camera of the machine.
#[napi(object)]
pub struct CameraEntry {
    /// What opens it.
    pub id: String,
    /// Its name.
    pub name: String,
}

/// A picture size, in pixels.
#[derive(Clone, Copy)]
pub(crate) struct Size {
    pub(crate) width: u32,
    pub(crate) height: u32,
}

/// One picture: `data` is `width * height` pixels of red, green, blue, opaque, top row first.
#[napi(object)]
pub struct VideoFrame {
    /// Pixels across.
    pub width: u32,
    /// Pixels down.
    pub height: u32,
    /// Counts up from one picture to the next; hand it back to `next_frame`.
    pub sequence: u32,
    /// The pixels.
    pub data: Uint8Array,
}

/// The cameras of the machine. Listing opens none of them.
#[napi]
pub fn list_cameras() -> Result<Vec<CameraEntry>> {
    platform::list()
}

/// An open camera.
#[napi]
pub struct CameraHandle {
    size: Size,
    mailbox: Arc<Mailbox>,
    capture: Option<platform::Capture>,
}

/// Opens a camera, asking for about `width` by `height`; it may give another size, see `width`.
/// Opening takes a moment, so it settles a promise.
#[napi(ts_return_type = "Promise<CameraHandle>")]
pub fn open_camera(env: Env, id: String, width: u32, height: u32) -> Result<Object<'static>> {
    run(env, move || {
        let mailbox = Arc::new(Mailbox::default());
        let (capture, size) = platform::open(&id, Size { width, height }, Arc::clone(&mailbox))?;
        Ok(CameraHandle {
            size,
            mailbox,
            capture: Some(capture),
        })
    })
}

#[napi]
impl CameraHandle {
    /// Pixels across what the camera gives.
    #[napi(getter)]
    pub fn width(&self) -> u32 {
        self.size.width
    }

    /// Pixels down what the camera gives.
    #[napi(getter)]
    pub fn height(&self) -> u32 {
        self.size.height
    }

    /// The next picture newer than `after` (the `sequence` of the last one read, 0 at first);
    /// `null` once the handle is closed, a rejection when the camera failed.
    #[napi(ts_return_type = "Promise<VideoFrame | null>")]
    pub fn next_frame(&self, env: Env, after: u32) -> Result<Object<'static>> {
        if self.capture.is_none() {
            return Err(closed());
        }
        let mailbox = Arc::clone(&self.mailbox);
        let size = self.size;
        run(env, move || match mailbox.wait_next(after) {
            Wait::Frame { sequence, data } => Ok(Some(VideoFrame {
                width: size.width,
                height: size.height,
                sequence,
                data: Uint8Array::from(data),
            })),
            Wait::Ended(End::Closed) => Ok(None),
            Wait::Ended(End::Failed(reason)) => Err(ErrorName::NotReadable.error(reason)),
        })
    }

    /// Releases the camera.
    #[napi]
    pub fn close(&mut self) {
        if let Some(mut capture) = self.capture.take() {
            capture.stop();
        }
        self.mailbox.finish(End::Closed);
    }
}
