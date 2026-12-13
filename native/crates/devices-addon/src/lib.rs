//! The optional Node addon of `intellij-svelte/web-apis/devices`: the machine's devices.
//!
//! Only a plugin that imports that module ships it, and it loads on the first use. An error's
//! message starts with the `DOMException` name the web API rejects with. Closing a handle joins
//! its thread, so the device is free again when `close` returns, which a dev run's swap needs.

pub mod background;
pub mod bluetooth;
pub mod camera;
mod error;
pub mod gamepad;
pub mod geolocation;
pub mod hid;
#[cfg(windows)]
pub(crate) mod media_foundation;
pub mod midi;
pub mod serial;
pub mod usb;
pub mod video;
