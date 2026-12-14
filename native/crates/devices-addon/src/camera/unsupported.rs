//! A platform without a camera backend.
#![expect(
    clippy::unused_self,
    reason = "the stubs keep the signatures of the Windows backend"
)]

use std::sync::Arc;

use napi::Result;

use crate::camera::frame::Mailbox;
use crate::camera::{CameraEntry, Size};
use crate::error::ErrorName;

fn missing() -> napi::Error {
    ErrorName::NotSupported.error("cameras are read only on Windows so far")
}

/// What stops a capture; none here.
pub(super) struct Capture;

impl Capture {
    pub(super) fn stop(&mut self) {}
}

pub(super) fn list() -> Result<Vec<CameraEntry>> {
    Err(missing())
}

pub(super) fn open(_: &str, _: Size, _: Arc<Mailbox>) -> Result<(Capture, Size)> {
    Err(missing())
}
